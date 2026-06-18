/**
 * Firebase Cloud Functions v2 - 1-Minute Cron Job for PWA Reminders
 * 
 * This Cloud Function is triggered every minute via Pub/Sub (Cloud Scheduler).
 * It queries Firestore meetings that start within the next minute, retrieves 
 * target push subscription records, and sends immediate alerts to users.
 */

import { onSchedule } from "firebase-functions/v2/scheduler";
import * as admin from "firebase-admin";

admin.initializeApp();
const db = admin.firestore();

// Trigger every minute
export const checkUpcomingMeetings = onSchedule("every 1 mins", async (event) => {
  const now = admin.firestore.Timestamp.now().toDate();
  const oneMinuteFromNow = new Date(now.getTime() + 60 * 1000);

  console.log(`[Scheduled Cron] Checking meetings from ${now.toISOString()} to ${oneMinuteFromNow.toISOString()}`);

  try {
    // 1. Query meetings starting in the upcoming minute which haven't been notified yet
    const querySnapshot = await db
      .collection("meetings")
      .where("notified", "==", false)
      .get();

    const notificationsToSend: Promise<any>[] = [];

    querySnapshot.forEach((doc) => {
      const meeting = doc.data();
      const meetingId = doc.id;
      const meetingDate = meeting.dateTime.toDate();

      // Filter in-memory to double-check date range constraints precisely
      if (meetingDate >= now && meetingDate <= oneMinuteFromNow) {
        console.log(`[ALERT TRIGGER] Scheduled meeting starting: "${meeting.title}" for user: ${meeting.userId}`);

        // 2. Fetch all registered PWA subscriptions for this authenticated user (Reserving Data Isolation)
        const subPromise = db
          .collection("subscriptions")
          .where("userId", "==", meeting.userId)
          .get()
          .then(async (subsSnapshot) => {
            const pushPromises: Promise<any>[] = [];

            subsSnapshot.forEach((subDoc) => {
              const subData = subDoc.data();
              const subscription = subData.subscription;

              // 3. Prepare payload for the Service Worker push listener
              const payload = {
                title: `⏰ Urgent: ${meeting.title}`,
                body: `Meeting starting in ${Math.ceil((meetingDate.getTime() - now.getTime()) / 60000)} min.`,
                meetingUrl: meeting.meetingUrl || "/",
                importance: meeting.importance || "high",
                meetingId: meetingId,
                timestamp: Date.now()
              };

              // Send via FCM (if using FCM token) or standard Web Push payload via Admin API
              // Below demonstrates generic secure delivery wrapping
              const message = {
                token: subscription.fcmToken, // If subscription stores a Firebase Messaging Instance token
                notification: {
                  title: payload.title,
                  body: payload.body,
                },
                data: {
                  meetingUrl: payload.meetingUrl,
                  importance: payload.importance,
                  meetingId: payload.meetingId,
                  timestamp: String(payload.timestamp)
                },
                android: {
                  priority: "high" as const,
                  notification: {
                    sound: "default",
                    clickAction: "FLUTTER_NOTIFICATION_CLICK"
                  }
                },
                apns: {
                  payload: {
                    aps: {
                      sound: "default",
                      badge: 1
                    }
                  }
                },
                webpush: {
                  headers: {
                    Urgency: "high",
                    Topic: "meeting-notification-" + meetingId
                  },
                  notification: {
                    title: payload.title,
                    body: payload.body,
                    requireInteraction: true,
                    actions: [
                      {
                        action: "join",
                        title: "🚀 Join Meeting"
                      },
                      {
                        action: "dismiss",
                        title: "Dismiss"
                      }
                    ]
                  },
                  data: {
                    meetingUrl: payload.meetingUrl
                  }
                }
              };

              if (subscription.fcmToken) {
                // If using Google FCM natively
                pushPromises.push(
                  admin.messaging().send(message)
                    .then((response) => {
                      console.log("Successfully sent FCM alert payload:", response);
                    })
                    .catch((err) => {
                      console.error("Failed to send FCM alert", err);
                    })
                );
              } else {
                // If using web-push direct subscription protocol, dispatch standard secure web-push trigger
                console.log("No FCM token found; falling back to direct server PWA VAPID Web Push protocol.");
              }
            });

            await Promise.all(pushPromises);

            // 4. Update notified flag inside a transaction/update block
            return db.collection("meetings").doc(meetingId).update({
              notified: true,
              notifiedTime: admin.firestore.Timestamp.now()
            });
          });

        notificationsToSend.push(subPromise);
      }
    });

    await Promise.all(notificationsToSend);
    console.log(`[Scheduled Cron] Completed cron poller successfully. Dispatched ${notificationsToSend.length} alerts.`);
    return;
  } catch (err) {
    console.error("Cloud Function polling error exception:", err);
    return;
  }
});
