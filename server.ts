import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import webpush from "web-push";
import { initializeApp } from "firebase/app";
import { 
  getFirestore, 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  updateDoc, 
  doc, 
  Timestamp 
} from "firebase/firestore";
import {
  initializeAuth,
  inMemoryPersistence,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword
} from "firebase/auth";


const PORT = 3000;
const app = express();

app.use(express.json());

// 1. Setup VAPID Keys for Web Push
let vapidPublicKey = process.env.VAPID_PUBLIC_KEY || "";
let vapidPrivateKey = process.env.VAPID_PRIVATE_KEY || "";

if (!vapidPublicKey || !vapidPrivateKey) {
  console.log("No VAPID keys found in environment. Generating dynamic ones...");
  const keys = webpush.generateVAPIDKeys();
  vapidPublicKey = keys.publicKey;
  vapidPrivateKey = keys.privateKey;
}

webpush.setVapidDetails(
  "mailto:dattabarsha9@gmail.com",
  vapidPublicKey,
  vapidPrivateKey
);

// 2. Initialize Client Firebase SDK on Server-Side to work with rules easily
let db: any = null;
let serverAuth: any = null;

try {
  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(configPath)) {
    const rawConfig = fs.readFileSync(configPath, "utf-8");
    const parsed = JSON.parse(rawConfig);
    
    const firebaseConfig = {
      projectId: parsed.projectId,
      appId: parsed.appId,
      apiKey: parsed.apiKey,
      authDomain: parsed.authDomain,
      storageBucket: parsed.storageBucket,
      messagingSenderId: parsed.messagingSenderId
    };

        const firebaseApp = initializeApp(firebaseConfig, "server-app");
    const dbId = parsed.firestoreDatabaseId || "ai-studio-078b9803-8bc3-4c6a-88f3-a6bfb816c309";
    db = getFirestore(firebaseApp, dbId);
    
    // Explicitly initialize Auth with inMemoryPersistence on node.js server
    serverAuth = initializeAuth(firebaseApp, {
      persistence: inMemoryPersistence
    });

    const SECURE_EMAIL = "server-cron@pwa-meeting-reminders.com";
    const SECURE_PASS = "ServerCronPassword123!";

    // Settle authentication on boot
    signInWithEmailAndPassword(serverAuth, SECURE_EMAIL, SECURE_PASS)
      .then(() => {
        console.log("💚 Server Cron user authenticated successfully in Firestore.");
      })
      .catch((error: any) => {
        if (
          error.code === "auth/user-not-found" || 
          error.code === "auth/invalid-credential" || 
          error.code === "auth/cannot-find-user"
        ) {
          createUserWithEmailAndPassword(serverAuth, SECURE_EMAIL, SECURE_PASS)
            .then(() => {
              console.log("💚 Created server-only cron authentication user.");
            })
            .catch((err) => {
              console.error("Failed to create backup server-cron identity:", err);
            });
        } else {
          console.error("[Auth Failure] Server-side Firebase Authentication failed:", error);
        }
      });
    
    console.log(`\n💚 Client Firebase SDK initialized on server-side with secure background identity. DB: ${dbId}`);

  } else {
    console.warn("firebase-applet-config.json not found.");
  }
} catch (error) {
  console.error("Failed to initialize server-side client Firebase SDK:", error);
}

// 3. Keep track of subscriptions in memory as fallback
const localSubscriptions: Map<string, any[]> = new Map();

// 4. REST Endpoints for Push Subscription and Testing
app.get("/api/vapid-public-key", (req, res) => {
  res.json({ publicKey: vapidPublicKey });
});

// Register Subscription
app.post("/api/register-subscription", async (req, res) => {
  const { auth: clientAuth, subscription } = req.body;
  if (!subscription) {
    return res.status(400).json({ error: "Missing subscription object" });
  }

  const userId = clientAuth?.uid || "anonymous";
  console.log(`[Push Registration] Registering endpoint for user: ${userId}`);

  // Push to local memory in case firestore is busy
  let userSubs = localSubscriptions.get(userId) || [];
  if (!userSubs.some(s => s.endpoint === subscription.endpoint)) {
    userSubs.push(subscription);
    localSubscriptions.set(userId, userSubs);
  }

  // Also write to Firestore directly
  if (db && clientAuth?.uid) {
    try {
      const subsRef = collection(db, "subscriptions");
      const q = query(
        subsRef, 
        where("userId", "==", userId),
        where("serverSecretToken", "==", "cron-secret-meeting-reminder-token-938fd82348")
      );
      const snaps = await getDocs(q);
      
      let exists = false;
      snaps.forEach((docSnap: any) => {
        const d = docSnap.data();
        if (d.subscription?.endpoint === subscription.endpoint) {
          exists = true;
        }
      });

      if (!exists) {
        await addDoc(subsRef, {
          userId: userId,
          subscription: subscription,
          serverSecretToken: "cron-secret-meeting-reminder-token-938fd82348",
          createdAt: Timestamp.now()
        });
        console.log(`[Firestore Client] Saved subscription for user ${userId}`);
      }
    } catch (err) {
      console.error("Could not write subscription to Firestore:", err);
    }
  }

  res.status(201).json({ status: "success", userId });
});

// Trigger Active Manual Test Push API
app.post("/api/trigger-test-push", async (req, res) => {
  const { auth: clientAuth, payload } = req.body;
  const userId = clientAuth?.uid || "anonymous";
  
  console.log(`[Push Dispatch] Sending instant test push notification to user: ${userId}`);

  const notificationPayload = JSON.stringify({
    title: payload?.title || "⚡ Test Reminder Connection",
    body: payload?.body || "If you see this, your PWA push architecture is active and running!",
    meetingUrl: payload?.meetingUrl || "/",
    importance: payload?.importance || "high",
    meetingId: "test-sync-" + Date.now(),
    timestamp: Date.now()
  });

  // Collect subscriptions from memory and Firestore
  let subscriptions: any[] = [];

  // Memory load
  const localM = localSubscriptions.get(userId);
  if (localM) subscriptions.push(...localM);

  // Firestore load with Server Session authenticated access
  if (db && clientAuth?.uid) {
    try {
      const subsRef = collection(db, "subscriptions");
      const q = query(
        subsRef, 
        where("userId", "==", userId)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap: any) => {
        subscriptions.push(docSnap.data().subscription);
      });
    } catch (e) {
      console.error("[Firestore Client] Error reading subscriptions for test push:", e);
    }
  }

  // Deduplicate endpoints
  const uniqueSubs = Array.from(new Map(subscriptions.map(s => [s.endpoint, s])).values());

  if (uniqueSubs.length === 0) {
    return res.status(404).json({
      error: "No active push subscription found for this user context.",
      resolutions: [
        "Enable notifications in browser settings.",
        "Click 'Authorize & Enable Push' button on PWA home screen."
      ]
    });
  }

  let successCount = 0;
  let failureCount = 0;

  await Promise.all(
    uniqueSubs.map(async (sub) => {
      try {
        await webpush.sendNotification(sub, notificationPayload);
        successCount++;
      } catch (err: any) {
        console.error("Web Push Error:", err.statusCode, err.message);
        failureCount++;
      }
    })
  );

  res.json({
    status: "dispatched",
    recipients: uniqueSubs.length,
    successes: successCount,
    failures: failureCount
  });
});

// 5. 1-Minute Meeting Checker Background Cron Task (CRITICAL)
// Polling interval checking database for upcoming meetings and sending alerts.
// Runs every 15 seconds in dev to make notifications highly responsive.
const RUN_INTERVAL_MS = 15000;

setInterval(async () => {
  if (!db || !serverAuth || !serverAuth.currentUser) return;

  try {
    const now = new Date();
    const twoMinutesFromNow = new Date(now.getTime() + 2 * 60 * 1000);
    
    // We fetch all non-notified meetings and filter date in memory
    const meetingsRef = collection(db, "meetings");
    const qMeetings = query(
      meetingsRef, 
      where("notified", "==", false),
      where("serverSecretToken", "==", "cron-secret-meeting-reminder-token-938fd82348")
    );
    const querySnapshot = await getDocs(qMeetings);

    for (const docSnap of querySnapshot.docs) {
      const meetingId = docSnap.id;
      const meeting = docSnap.data();
      
      let meetingDate: Date;
      if (meeting.dateTime instanceof Timestamp) {
        meetingDate = meeting.dateTime.toDate();
      } else if (meeting.dateTime && typeof meeting.dateTime.toDate === 'function') {
        meetingDate = meeting.dateTime.toDate();
      } else {
        meetingDate = new Date(meeting.dateTime);
      }

      // Check if meeting starts in next 2 minutes and is in future or current
      const isUpcoming = meetingDate >= now && meetingDate <= twoMinutesFromNow;
      
      if (isUpcoming) {
        console.log(`[ALERT TRIGGERED] Meeting "${meeting.title}" is starting at ${meetingDate.toLocaleTimeString()}`);

        const userId = meeting.userId;
        const subsRef = collection(db, "subscriptions");
        const qSubs = query(
          subsRef, 
          where("userId", "==", userId),
          where("serverSecretToken", "==", "cron-secret-meeting-reminder-token-938fd82348")
        );
        const subsSnapshot = await getDocs(qSubs);
        
        let subscriptions: any[] = [];
        
        // Load Firestore subscriptions
        subsSnapshot.forEach((sDoc: any) => {
          subscriptions.push(sDoc.data().subscription);
        });

        // Load Memory subscriptions fallback
        const localM = localSubscriptions.get(userId);
        if (localM) subscriptions.push(...localM);

        // Deduplicate
        const uniqueSubs = Array.from(new Map(subscriptions.map(s => [s.endpoint, s])).values());

        const payload = JSON.stringify({
          title: `💼 Urgent: ${meeting.title}`,
          body: `Meeting starting in ${Math.ceil((meetingDate.getTime() - now.getTime()) / 60000)} minute(s). Click to join room.`,
          meetingUrl: meeting.meetingUrl || "/",
          importance: meeting.importance || "high",
          meetingId: meetingId,
          timestamp: Date.now()
        });

        console.log(`Sending alarms to ${uniqueSubs.length} registered subscriptions for user ${userId}`);

        await Promise.all(
          uniqueSubs.map(async (sub) => {
            try {
              await webpush.sendNotification(sub, payload);
            } catch (err) {
              console.error("[Cron Push Fail] Sub expired or unreachable:", err);
            }
          })
        );

        // Mark as notified inside Firestore database using Client SDK authenticated privileges
        try {
          const docRef = doc(db, "meetings", meetingId);
          await updateDoc(docRef, { 
            notified: true,
            serverSecretToken: "cron-secret-meeting-reminder-token-938fd82348"
          });
          console.log(`[Cron Poller] Marked ${meetingId} as notified.`);
        } catch (updateErr) {
          console.error("Failed to update notification flag in Firestore:", updateErr);
        }
      }
    }

  } catch (error) {
    console.error("[Cron Poller Exception]:", error);
  }
}, RUN_INTERVAL_MS);

// 6. Server Initialization and Vite Middleware Mounting
async function startServer() {
  app.get("/api/health", (req, res) => {
    res.json({ status: "healthy", databaseInit: !!db });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`\n=================================================`);
    console.log(`🚀 PWA Meeting Reminders running on port ${PORT}`);
    console.log(`🔋 Background Cron: Polling database every 15s`);
    console.log(`=================================================\n`);
  });
}

startServer();
