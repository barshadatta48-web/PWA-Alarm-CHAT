import React, { useState, useEffect, useMemo } from 'react';
import { 
  BellRing, 
  Trash2, 
  Volume2, 
  ShieldAlert, 
  Check, 
  MapPin, 
  CalendarClock,
  Clock,
  ExternalLink,
  Pencil,
  Download,
  RotateCcw,
  Archive,
  Tag
} from 'lucide-react';
import { auth, db } from './firebase';
import { 
  signInAnonymously, 
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  onSnapshot, 
  deleteDoc, 
  doc, 
  Timestamp,
  updateDoc
} from 'firebase/firestore';

// Text dictionaries for English & Bengali translations
const TRANSLATIONS = {
  en: {
    appTitle: "PULSE REMIND",
    appSubtitle: "Production Loop Rig",
    setReminder: "SET RECURRING REMINDER",
    meetingTitle: "Meeting Title",
    meetingTitlePlaceholder: "e.g., Development Sync",
    meetingDescription: "Meeting Description / Notes",
    meetingNotesPlaceholder: "Paste links, agenda items, or checklists here...",
    actualTime: "Actual Meeting Time",
    timingRule: "Alert Timing Rules",
    chimeSound: "Alert Chime Sound",
    armButton: "Save Option",
    arming: "Saving...",
    activeCycles: "ACTIVE RECURRING CYCLES",
    noTimers: "No recurring timers armed.",
    statusArmed: "ARMED",
    statusSent: "SENT",
    statusLapsed: "LAPSED",
    startsIn: "Starts in",
    sec: "s",
    min: "m",
    overdue: "lapsed",
    joinRoom: "Join Room ↗",
    notifStatus: "Active background dispatch synchronization active",
    authStatus: "Comp isolated",
    reUnmuteTitle: "Audio: Click anywhere on screen to enable beep",
    rules: "15 Mins Before Meeting",
    rulesAt: "At Time of Event",
    rules5: "5 Mins Before Meeting",
    rules30: "30 Mins Before Meeting",
    rules60: "1 Hour Before Meeting",
    classicWrist: "Classic Digital Wristwatch",
    sirenAlarm: "Siren Alarm Loop",
    highBeep: "High Pitch Beep",
    updateButton: "Save Changes",
    updating: "Saving...",
    editModeHeader: "EDIT RECURRING REMINDER",
    cancelEdit: "Cancel Edit",
    editSuccess: "💚 Reminder Saved Successfully",
    statusDone: "DONE",
    snoozeLabel: "Snooze 5m",
    doneLabel: "Done",
    reopenLabel: "Reopen",
    exportAllICS: "Export All (.ics)",
    exportICS: "Export .ics",
    bulkMarkDone: "Mark Done",
    bulkDelete: "Delete",
    bulkSelected: "selected",
    clearSelection: "Clear",
    selectAll: "Select All",
    deselectAll: "Deselect All",
    historyTitle: "ARCHIVE & HISTORY (LAST 30 DAYS)",
    noHistory: "No recently completed meetings archived.",
    restore: "Restore",
    deletePermanently: "Delete Permanently",
    historySectionDesc: "Completed loops under 30 days are archived here.",
    tagsLabel: "TAGS",
    tagWork: "Work",
    tagPersonal: "Personal",
    tagUrgent: "Urgent",
    tagImportant: "Important",
    summaryTitle: "SUMMARY DASHBOARD",
    upcomingLabel: "Upcoming",
    overdueLabel: "Overdue",
    todayLabel: "Today"
  },
  bn: {
    appTitle: "পালস রিমাইন্ড",
    appSubtitle: "প্রোডাকশন লুপ রিগ",
    setReminder: "পুনরাবৃত্তিমূলক অনুস্মারক সেট করুন",
    meetingTitle: "মিটিংয়ের শিরোনাম",
    meetingTitlePlaceholder: "যেমন: ডেভেলপমেন্ট সিঙ্ক",
    meetingDescription: "মিটিংয়ের বিবরণ / নোটস",
    meetingNotesPlaceholder: "এখানে লিঙ্ক, এজেন্ডা আইটেম বা চেকলিস্ট পেস্ট করুন...",
    actualTime: "মিটিংয়ের প্রকৃত সময়",
    timingRule: "অ্যালার্ট সময়সূচীর নিয়ম",
    chimeSound: "অ্যালার্টের রিংটোন শব্দ",
    armButton: "সংরক্ষণ করুন (Save)",
    arming: "সংরক্ষণ করা হচ্ছে...",
    activeCycles: "সক্রিয় পুনরাবৃত্তিমূলক চক্রসমূহ",
    noTimers: "কোনো পুনরাবৃত্তিমূলক টাইমার সক্রিয় নেই।",
    statusArmed: "সচল",
    statusSent: "পাঠানো হয়েছে",
    statusLapsed: "সময় পার হয়েছে",
    startsIn: "শুরু হবে",
    sec: "সেকেন্ডে",
    min: "মিনিটে",
    overdue: "পেরিয়ে গেছে",
    joinRoom: "রুমে প্রবেশ ↗",
    notifStatus: "ব্যাকগ্রাউন্ড নোটিফিকেশন সচল রয়েছে",
    authStatus: "সুরক্ষিত ডেটা কম্পার্টমেন্ট",
    reUnmuteTitle: "অডিও: শব্দ সচল করতে স্ক্রিনে যেকোনো জায়গায় ক্লিক করুন",
    rules: "মিটিংয়ের ১৫ মিনিট আগে",
    rulesAt: "মিটিংয়ের শুরুতে",
    rules5: "মিটিংয়ের ৫ মিনিট আগে",
    rules30: "মিটিংয়ের ৩০ মিনিট আগে",
    rules60: "মিটিংয়ের ১ ঘণ্টা আগে",
    classicWrist: "ক্লাসিক ডিজিটাল রিস্টওয়াচ",
    sirenAlarm: "সাইরেন অ্যালার্ট লুপ",
    highBeep: "হাই পিচ বিপ শব্দ",
    updateButton: "পরিবর্তন সংরক্ষণ করুন (Save)",
    updating: "সংরক্ষণ করা হচ্ছে...",
    editModeHeader: "রিকারিং অনুস্মারক পরিবর্তন করুন",
    cancelEdit: "বাতিল করুন",
    editSuccess: "💚 অনুস্মারক সফলভাবে সংরক্ষণ করা হয়েছে",
    statusDone: "সম্পন্ন",
    snoozeLabel: "৫মি. স্নুজ",
    doneLabel: "সম্পন্ন",
    reopenLabel: "পুনরায় খুলুন",
    exportAllICS: "সব রপ্তানি করুন (.ics)",
    exportICS: "রপ্তানি (.ics)",
    bulkMarkDone: "সম্পন্ন চিহ্নিত করুন",
    bulkDelete: "মুছে ফেলুন",
    bulkSelected: "নির্বাচিত",
    clearSelection: "মুছুন",
    selectAll: "সব সিলেক্ট করুন",
    deselectAll: "সব ডি-সিলেক্ট করুন",
    historyTitle: "আর্কাইভ ও ইতিহাস (বিগত ৩০ দিন)",
    noHistory: "সম্প্রতি সম্পন্ন কোনো মিটিং আর্কাইভে নেই।",
    restore: "পুনরুদ্ধার করুন",
    deletePermanently: "স্থায়ীভাবে মুছুন",
    historySectionDesc: "সম্পন্ন অনুস্মারক ৩০ দিন পর্যন্ত এখানে সংরক্ষিত থাকবে।",
    tagsLabel: "ট্যাগসমূহ",
    tagWork: "কাজ",
    tagPersonal: "ব্যক্তিগত",
    tagUrgent: "জরুরী",
    tagImportant: "গুরুত্বপূর্ণ",
    summaryTitle: "ড্যাশবোর্ড সারসংক্ষেপ",
    upcomingLabel: "আসন্ন",
    overdueLabel: "সময়োত্তীর্ণ",
    todayLabel: "আজকের"
  }
};

export default function App() {
  const [lang, setLang] = useState<'en' | 'bn'>('en');
  const t = TRANSLATIONS[lang];

  // Auth & Storage
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [currentTime, setCurrentTime] = useState(new Date());

  const activeMeetings = meetings.filter(m => !m.done);
  const historyMeetings = meetings.filter(m => m.done && (() => {
    let compMs = 0;
    if (m.completedAt instanceof Timestamp) {
      compMs = m.completedAt.toMillis();
    } else if (m.completedAt) {
      compMs = new Date(m.completedAt).getTime();
    } else if (m.dateTime instanceof Timestamp) {
      compMs = m.dateTime.toMillis();
    } else if (m.dateTime) {
      compMs = new Date(m.dateTime).getTime();
    } else {
      return true; // fallback
    }
    const ageMs = Date.now() - compMs;
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    return ageMs <= thirtyDaysMs;
  })());

  const stats = useMemo(() => {
    let upcoming = 0;
    let overdue = 0;
    let today = 0;

    const todayString = currentTime.toDateString();

    activeMeetings.forEach((meet) => {
      let triggerMs = 0;
      let actualMs = 0;

      if (meet.dateTime instanceof Timestamp) {
        triggerMs = meet.dateTime.toMillis();
      } else if (meet.dateTime) {
        triggerMs = new Date(meet.dateTime).getTime();
      }

      if (meet.actualMeetingTime instanceof Timestamp) {
        actualMs = meet.actualMeetingTime.toMillis();
      } else if (meet.actualMeetingTime) {
        actualMs = new Date(meet.actualMeetingTime).getTime();
      } else {
        actualMs = triggerMs;
      }

      const diffSec = Math.ceil((triggerMs - currentTime.getTime()) / 1000);
      const isOver = diffSec < 0;

      if (isOver) {
        overdue++;
      } else {
        upcoming++;
      }

      const meetDateString = new Date(actualMs).toDateString();
      if (meetDateString === todayString) {
        today++;
      }
    });

    return { upcoming, overdue, today };
  }, [activeMeetings, currentTime]);

  // Form states matching layout screenshot
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingDescription, setMeetingDescription] = useState('');
  const [meetingTime, setMeetingTime] = useState('');
  const [alertTimingRule, setAlertTimingRule] = useState('15'); // default '15' mins
  const [alertChimeSound, setChimeSound] = useState('Classic Digital Wristwatch');
  const [meetingTags, setMeetingTags] = useState<string[]>([]);
  const [editingMeetingId, setEditingMeetingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Push, Auth, and Audio statuses
  const [pushStatus, setPushStatus] = useState<'unsupported' | 'prompt' | 'granted' | 'denied'>('prompt');
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionAlert, setActionAlert] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  // Sync clocks
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Secure compartment logic: Anonymous Auth and background service worker loading
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (userData) => {
      setUser(userData);
      if (!userData) {
        signInAnonymously(auth).catch(err => {
          console.error("Anonymous authentication compartment failed:", err);
        });
      }
    });
    return unsubscribe;
  }, []);

  // Sync PWA web-push worker & subscriptions
  useEffect(() => {
    // Detect web push
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('unsupported');
      return;
    }

    const permission = Notification.permission;
    setPushStatus(permission === 'granted' ? 'granted' : permission === 'denied' ? 'denied' : 'prompt');

    // Register SW
    navigator.serviceWorker.register('/sw.js')
      .then((reg) => {
        console.log("PWA Service Worker registered.");
        if (permission === 'granted') {
          // Sync existing subscription
          subscribeToPushNotifications(false);
        }
      })
      .catch((err) => console.error("SW err:", err));
  }, []);

  // Listen to incoming messages from SW to sound alert beep
  useEffect(() => {
    const handleSWMessage = (event: MessageEvent) => {
      const data = event.data;
      if (data && data.type === 'TRIGGER_ALARM_SOUND') {
        playSynthBeep(data.chimeSound || alertChimeSound);
        triggerTemporaryAlert('success', `📢 ${data.title}`);
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSWMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSWMessage);
  }, [alertChimeSound]);

  // Subscribe user to Firestore/Server notifications
  const subscribeToPushNotifications = async (showLogs = true) => {
    try {
      const permission = Notification.permission;
      if (permission === 'denied') return;

      const reg = await navigator.serviceWorker.ready;
      
      // Load dynamic VAPID configuration
      const keyResponse = await fetch('/api/vapid-public-key');
      const { publicKey } = await keyResponse.json();
      if (!publicKey) return;

      const padding = '='.repeat((4 - (publicKey.length % 4)) % 4);
      const base64 = (publicKey + padding).replace(/\-/g, '+').replace(/_/g, '/');
      const rawData = window.atob(base64);
      const outputArray = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
      }

      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: outputArray
      });

      // Synchronize with backend
      const res = await fetch('/api/register-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth: auth.currentUser ? { uid: auth.currentUser.uid } : null,
          subscription: subscription
        })
      });

      if (res.ok) {
        setSubscriptionActive(true);
        if (showLogs) {
          triggerTemporaryAlert('success', lang === 'en' ? '💚 Notification system secured and active!' : '💚 সফলভাবে ব্যাকগ্রাউন্ড নোটিফিকেশন সচল করা হয়েছে!');
        }
      }
    } catch (err: any) {
      console.warn("Push subscription sync failed:", err);
    }
  };

  // Secure compartmental Firestore listener
  useEffect(() => {
    if (!user) {
      setMeetings([]);
      return;
    }

    const q = query(
      collection(db, 'meetings'),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((docSnap) => {
        list.push({ id: docSnap.id, ...docSnap.data() });
      });
      // Sort in-memory to prevent requiring composite index on first load
      list.sort((a, b) => {
        const timeA = a.dateTime instanceof Timestamp ? a.dateTime.toMillis() : new Date(a.dateTime).getTime();
        const timeB = b.dateTime instanceof Timestamp ? b.dateTime.toMillis() : new Date(b.dateTime).getTime();
        return timeA - timeB;
      });
      setMeetings(list);
    }, (error) => {
      console.error("Firestore synchronizer failure:", error);
    });

    return unsubscribe;
  }, [user]);

  // Audio system unlocking
  const unlockAudioContext = () => {
    if (audioUnlocked) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      setAudioUnlocked(true);
      console.log("Audio pipeline pre-unlocked successfully.");
    } catch (e) {
      console.error(e);
    }
  };

  // Sound synthesis engine using original retro pager guidelines
  const playSynthBeep = (chimeType: string) => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      if (chimeType === 'Siren alarm loop') {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(450, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(900, audioCtx.currentTime + 0.5);
        osc.frequency.linearRampToValueAtTime(450, audioCtx.currentTime + 1.0);
        osc.frequency.linearRampToValueAtTime(900, audioCtx.currentTime + 1.5);
        
        gainNode.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.8);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 1.8);
      } else if (chimeType === 'High pitch beep') {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(1400, audioCtx.currentTime);
        
        gainNode.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.6);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + 1.6);
      } else {
        // "Classic Digital Wristwatch" - Triple periodic square chirps
        const duration = 0.10;
        const interval = 0.22;
        
        [0, 1, 2].forEach((i) => {
          const osc = audioCtx.createOscillator();
          const gainNode = audioCtx.createGain();
          
          osc.type = 'square';
          osc.frequency.setValueAtTime(950, audioCtx.currentTime + (i * interval));
          
          gainNode.gain.setValueAtTime(0, audioCtx.currentTime + (i * interval));
          gainNode.gain.setValueAtTime(0.08, audioCtx.currentTime + (i * interval));
          gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (i * interval) + duration);
          
          osc.connect(gainNode);
          gainNode.connect(audioCtx.destination);
          osc.start(audioCtx.currentTime + (i * interval));
          osc.stop(audioCtx.currentTime + (i * interval) + duration + 0.1);
        });
      }
    } catch (e) {
      console.warn("Autoplay blocked beep trigger:", e);
    }
  };

  const triggerTemporaryAlert = (type: 'success' | 'error', text: string) => {
    setActionAlert({ type, text });
    setTimeout(() => setActionAlert(null), 5000);
  };

  // Submits the new looped alarm parameters safely mapped with background timing rules
  const handleArmRecurringLoop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      triggerTemporaryAlert('error', 'Authentication initializing, please wait...');
      return;
    }
    if (!meetingTitle || !meetingTime) {
      triggerTemporaryAlert('error', lang === 'en' ? 'Provide title & meeting time.' : 'শিরোনাম এবং সময় প্রদান করুন।');
      return;
    }

    try {
      setSubmitting(true);
      unlockAudioContext();

      // Trigger user consent for PWA push messaging
      if (pushStatus === 'prompt') {
        const approved = await Notification.requestPermission();
        if (approved === 'granted') {
          setPushStatus('granted');
          await subscribeToPushNotifications(false);
        } else {
          setPushStatus('denied');
        }
      } else if (pushStatus === 'granted' && !subscriptionActive) {
        await subscribeToPushNotifications(false);
      }

      const actualDateString = new Date(meetingTime);
      const ruleOffsetMins = parseInt(alertTimingRule, 10) || 0;
      // Subtract ruleOffsetMins
      const triggerDateString = new Date(actualDateString.getTime() - (ruleOffsetMins * 60 * 1000));

      // Extract raw meet URL link if inside note
      let resolvedUrl = 'https://meet.google.com/abc-defg-hij';
      const urlMatches = meetingDescription.match(/(https?:\/\/[^\s]+)/g);
      if (urlMatches && urlMatches[0]) {
        resolvedUrl = urlMatches[0].trim();
      }

      if (editingMeetingId) {
        await updateDoc(doc(db, 'meetings', editingMeetingId), {
          title: meetingTitle,
          description: meetingDescription,
          actualMeetingTime: Timestamp.fromDate(actualDateString),
          dateTime: Timestamp.fromDate(triggerDateString), // Cron watches this trigger date
          meetingUrl: resolvedUrl,
          timingRule: alertTimingRule,
          chimeSound: alertChimeSound,
          tags: meetingTags,
          notified: false // Force reset notifying loop
        });
        setEditingMeetingId(null);
        triggerTemporaryAlert('success', t.editSuccess);
      } else {
        await addDoc(collection(db, 'meetings'), {
          userId: user.uid,
          title: meetingTitle,
          description: meetingDescription,
          actualMeetingTime: Timestamp.fromDate(actualDateString),
          dateTime: Timestamp.fromDate(triggerDateString), // Cron watches this trigger date
          meetingUrl: resolvedUrl,
          timingRule: alertTimingRule,
          chimeSound: alertChimeSound,
          importance: 'high',
          notified: false,
          tags: meetingTags,
          serverSecretToken: "cron-secret-meeting-reminder-token-938fd82348",
          createdAt: Timestamp.now()
        });
        triggerTemporaryAlert('success', lang === 'en' ? '💚 Recurring Loop Armed Successfully' : '💚 পুনরাবৃত্তিমূলক অনুস্মারক সচল হয়েছে');
      }

      // Clear input fields
      setMeetingTitle('');
      setMeetingDescription('');
      setMeetingTime('');
      setAlertTimingRule('15');
      setChimeSound('Classic Digital Wristwatch');
      setMeetingTags([]);
      
      playSynthBeep(alertChimeSound);
    } catch (err: any) {
      console.error(err);
      triggerTemporaryAlert('error', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDisarmLoop = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'meetings', id));
      triggerTemporaryAlert('success', lang === 'en' ? 'Loop Disarmed' : 'অনুস্মারক বন্ধ করা হয়েছে');
    } catch (err: any) {
      triggerTemporaryAlert('error', err.message);
    }
  };

  const handleSnooze = async (meet: any) => {
    try {
      let currentTriggerMs = 0;
      if (meet.dateTime instanceof Timestamp) {
        currentTriggerMs = meet.dateTime.toMillis();
      } else if (meet.dateTime && meet.dateTime.seconds) {
        currentTriggerMs = meet.dateTime.seconds * 1000;
      } else {
        currentTriggerMs = new Date(meet.dateTime).getTime();
      }

      // Snooze adds 5 minutes (5 * 60 * 1000 ms) to trigger time
      const newTriggerDate = new Date(currentTriggerMs + 5 * 60 * 1000);

      let currentActualMs = 0;
      if (meet.actualMeetingTime instanceof Timestamp) {
        currentActualMs = meet.actualMeetingTime.toMillis();
      } else if (meet.actualMeetingTime && meet.actualMeetingTime.seconds) {
        currentActualMs = meet.actualMeetingTime.seconds * 1000;
      } else {
        currentActualMs = new Date(meet.actualMeetingTime || meet.dateTime).getTime();
      }
      const newActualDate = new Date(currentActualMs + 5 * 60 * 1000);

      await updateDoc(doc(db, 'meetings', meet.id), {
        dateTime: Timestamp.fromDate(newTriggerDate),
        actualMeetingTime: Timestamp.fromDate(newActualDate),
        notified: false // allow warning buzzer again!
      });

      triggerTemporaryAlert('success', lang === 'en' ? '⏰ Snoozed for 5 more minutes' : '⏰ ৫ মিনিটের জন্য ডিলি করা হয়েছে');
    } catch (err: any) {
      triggerTemporaryAlert('error', err.message);
    }
  };

  const handleToggleDone = async (meet: any) => {
    try {
      const nextDoneState = !meet.done;
      await updateDoc(doc(db, 'meetings', meet.id), {
        done: nextDoneState,
        notified: nextDoneState ? true : meet.notified, // if done, silence notification
        completedAt: nextDoneState ? Timestamp.now() : null
      });
      triggerTemporaryAlert('success', lang === 'en' 
        ? (nextDoneState ? '✅ Marked as Done' : '🔄 Reactivated loop') 
        : (nextDoneState ? '✅ সম্পন্ন বলে চিহ্নিত করা হয়েছে' : '🔄 পুনরায় সচল করা হয়েছে')
      );
    } catch (err: any) {
      triggerTemporaryAlert('error', err.message);
    }
  };

  const handleSelectToggle = (id: string) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleBulkToggleDone = async () => {
    if (selectedIds.length === 0) return;
    try {
      const promises = selectedIds.map(id => {
        return updateDoc(doc(db, 'meetings', id), {
          done: true,
          notified: true,
          completedAt: Timestamp.now()
        });
      });
      await Promise.all(promises);
      setSelectedIds([]);
      triggerTemporaryAlert('success', lang === 'en' 
        ? `✅ Marked ${selectedIds.length} items as Done` 
        : `✅ ${selectedIds.length}টি উপাদান সম্পন্ন চিহ্নিত করা হয়েছে`
      );
    } catch (err: any) {
      triggerTemporaryAlert('error', err.message);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      const promises = selectedIds.map(id => deleteDoc(doc(db, 'meetings', id)));
      await Promise.all(promises);
      setSelectedIds([]);
      triggerTemporaryAlert('success', lang === 'en' 
        ? `🗑️ Deleted ${selectedIds.length} items` 
        : `🗑️ ${selectedIds.length}টি উপাদান মুছে ফেলা হয়েছে`
      );
    } catch (err: any) {
      triggerTemporaryAlert('error', err.message);
    }
  };

  const handleRestore = async (id: string) => {
    try {
      await updateDoc(doc(db, 'meetings', id), {
        done: false,
        completedAt: null,
        notified: false
      });
      triggerTemporaryAlert('success', lang === 'en' ? '🔄 Restored to Active List' : '🔄 পুনরায় সচল তালিকায় ফেরানো হয়েছে');
    } catch (err: any) {
      triggerTemporaryAlert('error', err.message);
    }
  };

  const handlePermanentDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'meetings', id));
      triggerTemporaryAlert('success', lang === 'en' ? '🗑️ Permanently Deleted' : '🗑️ স্থায়ীভাবে মুছে ফেলা হয়েছে');
    } catch (err: any) {
      triggerTemporaryAlert('error', err.message);
    }
  };

  const formatToICSDate = (date: Date): string => {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
  };

  const handleExportToICS = (items: any[], filename = 'meetings.ics') => {
    try {
      if (!items || items.length === 0) {
        triggerTemporaryAlert('error', lang === 'en' ? '⚠️ No meetings to export' : '⚠️ কোনো মিটিং নেই রপ্তানি করার জন্য');
        return;
      }

      const icsLines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Pulse Remind//Meeting Alerts//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH'
      ];

      items.forEach((meet) => {
        let actualDate: Date;
        if (meet.actualMeetingTime instanceof Timestamp) {
          actualDate = meet.actualMeetingTime.toDate();
        } else if (meet.actualMeetingTime && meet.actualMeetingTime.seconds) {
          actualDate = new Date(meet.actualMeetingTime.seconds * 1000);
        } else {
          actualDate = new Date(meet.actualMeetingTime || meet.dateTime);
        }

        // Default duration is 30 minutes
        const endDate = new Date(actualDate.getTime() + 30 * 60 * 1000);

        const dtstamp = formatToICSDate(new Date());
        const dtstart = formatToICSDate(actualDate);
        const dtend = formatToICSDate(endDate);

        const cleanTitle = (meet.title || 'Untitled Meeting')
          .replace(/\\/g, '\\\\')
          .replace(/;/g, '\\;')
          .replace(/,/g, '\\,')
          .replace(/\n/g, '\\n');

        let cleanDesc = (meet.description || '')
          .replace(/\\/g, '\\\\')
          .replace(/;/g, '\\;')
          .replace(/,/g, '\\,')
          .replace(/\n/g, '\\n');

        if (meet.meetingUrl) {
          cleanDesc += `\\n\\nMeeting URL: ${meet.meetingUrl}`;
        }

        icsLines.push('BEGIN:VEVENT');
        icsLines.push(`UID:${meet.id || Math.random().toString(36).substring(2)}@pulseremind.app`);
        icsLines.push(`DTSTAMP:${dtstamp}`);
        icsLines.push(`DTSTART:${dtstart}`);
        icsLines.push(`DTEND:${dtend}`);
        icsLines.push(`SUMMARY:${cleanTitle}`);
        if (cleanDesc) {
          icsLines.push(`DESCRIPTION:${cleanDesc}`);
        }
        if (meet.meetingUrl) {
          icsLines.push(`URL:${meet.meetingUrl}`);
        }
        icsLines.push('END:VEVENT');
      });

      icsLines.push('END:VCALENDAR');

      const icsString = icsLines.join('\r\n');
      const blob = new Blob([icsString], { type: 'text/calendar;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      triggerTemporaryAlert('success', lang === 'en' ? '📅 ICS file downloaded successfully!' : '📅 আইসিএস (.ics) ফাইল ডাউনলোড করা হয়েছে!');
    } catch (err: any) {
      console.error(err);
      triggerTemporaryAlert('error', err.message);
    }
  };

  const formatDateTimeLocal = (date: Date) => {
    const pad = (num: number) => String(num).padStart(2, '0');
    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());
    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const handleEditInit = (meet: any) => {
    let actualDate: Date;
    if (meet.actualMeetingTime instanceof Timestamp) {
      actualDate = meet.actualMeetingTime.toDate();
    } else if (meet.actualMeetingTime && meet.actualMeetingTime.seconds) {
      actualDate = new Date(meet.actualMeetingTime.seconds * 1000);
    } else {
      actualDate = new Date(meet.actualMeetingTime || meet.dateTime);
    }

    setEditingMeetingId(meet.id);
    setMeetingTitle(meet.title || '');
    setMeetingDescription(meet.description || '');
    setMeetingTime(formatDateTimeLocal(actualDate));
    setAlertTimingRule(meet.timingRule || '15');
    setChimeSound(meet.chimeSound || 'Classic Digital Wristwatch');
    setMeetingTags(meet.tags || []);
    
    // Scroll smoothly to form
    const formElement = document.getElementById('reminder-form-container');
    if (formElement) {
      formElement.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCancelEdit = () => {
    setEditingMeetingId(null);
    setMeetingTitle('');
    setMeetingDescription('');
    setMeetingTime('');
    setAlertTimingRule('15');
    setChimeSound('Classic Digital Wristwatch');
    setMeetingTags([]);
  };

  return (
    <div 
      onClick={unlockAudioContext}
      className="min-h-screen bg-[#0d0f19] text-[#eceff4] font-sans selection:bg-[#594dfc]/30 flex flex-col items-center justify-start py-10 px-4 scroll-smooth"
    >
      {/* Dynamic Header & Language Switcher */}
      <div className="w-full max-w-xl flex flex-col items-center mb-8">
        
        {/* Language Buttons exact look matching */}
        <div className="flex gap-2 mb-4">
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-3 py-1 text-xs border rounded-md transition duration-200 cursor-pointer ${
              lang === 'en'
                ? 'border-[#38bdf8] bg-white/5 text-[#38bdf8] font-medium'
                : 'border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => setLang('bn')}
            className={`px-3 py-1 text-xs border rounded-md transition duration-200 cursor-pointer ${
              lang === 'bn'
                ? 'border-[#38bdf8] bg-white/5 text-[#38bdf8] font-medium'
                : 'border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            বাংলা
          </button>
        </div>

        {/* Brand Header */}
        <h1 className="text-4xl md:text-5xl font-extrabold tracking-wider text-center text-[#594dfc] font-display">
          {t.appTitle}
        </h1>
        <p className="text-xs text-[#64748b] tracking-widest uppercase font-mono mt-2">
          {t.appSubtitle}
        </p>
      </div>

      {/* Main Single Column Layout Card Form */}
      <div className="w-full max-w-xl space-y-6">

        {/* Summary Dashboard */}
        <div className="grid grid-cols-3 gap-3">
          {/* Upcoming Card */}
          <div className="bg-[#121624] border border-[#1e293b] rounded-[18px] p-3 text-center sm:text-left flex flex-col sm:flex-row items-center sm:justify-between gap-2.5 transition duration-200 hover:border-[#1e293b]/80">
            <div className="space-y-0.5">
              <span className="text-[10px] text-[#64748b] font-mono tracking-wider uppercase block">
                {t.upcomingLabel}
              </span>
              <span className="text-lg sm:text-xl font-bold font-mono text-slate-100 block">
                {stats.upcoming}
              </span>
            </div>
            <div className="p-1.5 sm:p-2 bg-amber-500/10 text-amber-400 rounded-lg">
              <BellRing size={15} />
            </div>
          </div>

          {/* Overdue Card */}
          <div className="bg-[#121624] border border-[#1e293b] rounded-[18px] p-3 text-center sm:text-left flex flex-col sm:flex-row items-center sm:justify-between gap-2.5 transition duration-200 hover:border-[#1e293b]/80">
            <div className="space-y-0.5">
              <span className="text-[10px] text-[#64748b] font-mono tracking-wider uppercase block">
                {t.overdueLabel}
              </span>
              <span className="text-lg sm:text-xl font-bold font-mono text-slate-100 block">
                {stats.overdue}
              </span>
            </div>
            <div className={`p-1.5 sm:p-2 rounded-lg ${stats.overdue > 0 ? 'bg-rose-500/15 text-rose-400 ring-1 ring-rose-500/20' : 'bg-slate-500/10 text-slate-500'}`}>
              <ShieldAlert size={15} className={stats.overdue > 0 ? 'animate-pulse' : ''} />
            </div>
          </div>

          {/* Today Card */}
          <div className="bg-[#121624] border border-[#1e293b] rounded-[18px] p-3 text-center sm:text-left flex flex-col sm:flex-row items-center sm:justify-between gap-2.5 transition duration-200 hover:border-[#1e293b]/80">
            <div className="space-y-0.5">
              <span className="text-[10px] text-[#64748b] font-mono tracking-wider uppercase block">
                {t.todayLabel}
              </span>
              <span className="text-lg sm:text-xl font-bold font-mono text-slate-100 block">
                {stats.today}
              </span>
            </div>
            <div className="p-1.5 sm:p-2 bg-emerald-500/10 text-emerald-400 rounded-lg">
              <Clock size={15} />
            </div>
          </div>
        </div>
        
        {/* Alert Action feedback block */}
        {actionAlert && (
          <div className={`p-3 rounded-xl transition duration-300 text-center text-xs font-mono border ${
            actionAlert.type === 'success' 
            ? 'bg-[#10b981]/10 border-[#10b981]/30 text-[#10b981]' 
            : 'bg-[#ef4444]/10 border-[#ef4444]/30 text-[#ef4444]'
          }`}>
            {actionAlert.text}
          </div>
        )}

        {/* Primary Setting Card */}
        <div id="reminder-form-container" className="bg-[#121624] border border-[#1e293b] rounded-[24px] p-6 shadow-2xl">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xs font-bold text-[#64748b] font-mono tracking-wider uppercase">
              {editingMeetingId ? t.editModeHeader : t.setReminder}
            </h2>
            {editingMeetingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="text-[10px] font-mono px-2.5 py-1 border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 active:bg-red-500/30 rounded-lg transition duration-200 cursor-pointer"
              >
                {t.cancelEdit}
              </button>
            )}
          </div>

          <form onSubmit={handleArmRecurringLoop} className="space-y-4">
            
            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-[#8a99ad] mb-1.5 font-sans">
                {t.meetingTitle}
              </label>
              <input
                type="text"
                required
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                placeholder={t.meetingTitlePlaceholder}
                className="w-full bg-[#0a0c13] border border-[#1e293b] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-[#594dfc] transition duration-200"
              />
            </div>

            {/* Description / Notes */}
            <div>
              <label className="block text-xs font-semibold text-[#8a99ad] mb-1.5 font-sans">
                {t.meetingDescription}
              </label>
              <textarea
                value={meetingDescription}
                onChange={(e) => setMeetingDescription(e.target.value)}
                placeholder={t.meetingNotesPlaceholder}
                rows={3}
                className="w-full bg-[#0a0c13] border border-[#1e293b] rounded-xl px-4 py-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-[#594dfc] transition duration-200 resize-none font-sans"
              />
            </div>

            {/* Grid for timing inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#8a99ad] mb-1.5 font-sans">
                  {t.actualTime}
                </label>
                <input
                  type="datetime-local"
                  required
                  value={meetingTime}
                  onChange={(e) => setMeetingTime(e.target.value)}
                  className="w-full bg-[#0a0c13] border border-[#1e293b] rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#594dfc] transition duration-200"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#8a99ad] mb-1.5 font-sans">
                  {t.timingRule}
                </label>
                <select
                  value={alertTimingRule}
                  onChange={(e) => setAlertTimingRule(e.target.value)}
                  className="w-full bg-[#0a0c13] border border-[#1e293b] rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#594dfc] transition duration-200 cursor-pointer"
                >
                  <option value="0">{t.rulesAt}</option>
                  <option value="5">{t.rules5}</option>
                  <option value="15">{t.rules}</option>
                  <option value="30">{t.rules30}</option>
                  <option value="60">{t.rules60}</option>
                </select>
              </div>
            </div>

            {/* Sound Selection */}
            <div>
              <label className="block text-xs font-semibold text-[#8a99ad] mb-1.5 font-sans">
                {t.chimeSound}
              </label>
              <select
                value={alertChimeSound}
                onChange={(e) => setChimeSound(e.target.value)}
                className="w-full bg-[#0a0c13] border border-[#1e293b] rounded-xl px-4 py-3 text-xs text-white focus:outline-none focus:border-[#594dfc] transition duration-200 cursor-pointer"
              >
                <option value="Classic Digital Wristwatch">{t.classicWrist}</option>
                <option value="Siren alarm loop">{t.sirenAlarm}</option>
                <option value="High pitch beep">{t.highBeep}</option>
              </select>
            </div>

            {/* Tag Selection */}
            <div>
              <label className="block text-xs font-semibold text-[#8a99ad] mb-1.5 font-sans flex items-center gap-1">
                <Tag size={13} className="text-[#818cf8]" />
                <span>{t.tagsLabel}</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { value: 'Work', label: t.tagWork, badgeClass: 'bg-blue-500/10 text-blue-400 border border-blue-500/20' },
                  { value: 'Personal', label: t.tagPersonal, badgeClass: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' },
                  { value: 'Urgent', label: t.tagUrgent, badgeClass: 'bg-rose-500/10 text-rose-400 border border-rose-500/20' },
                  { value: 'Important', label: t.tagImportant, badgeClass: 'bg-amber-500/10 text-amber-400 border border-amber-500/20' }
                ].map((item) => {
                  const isSelected = meetingTags.includes(item.value);
                  return (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          setMeetingTags(meetingTags.filter(tag => tag !== item.value));
                        } else {
                          setMeetingTags([...meetingTags, item.value]);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer flex items-center gap-1.5 ${
                        isSelected 
                          ? `${item.badgeClass} ring-1 ring-[#594dfc]/40 scale-[1.03] shadow-md shadow-black/20`
                          : 'bg-[#0a0c13] border-[#1e293b] text-slate-500 hover:text-slate-300 hover:border-[#2e3d54]'
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Arm Button styled to match image exactly */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 px-4 bg-[#594dfc] hover:bg-[#483ee0] transition duration-200 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#594dfc]/25 disabled:opacity-50"
              >
                <BellRing size={14} /> 
                {submitting 
                  ? (editingMeetingId ? t.updating : t.arming) 
                  : (editingMeetingId ? t.updateButton : t.armButton)
                }
              </button>
            </div>

          </form>
        </div>

        {/* ACTIVE TIMERS AND CHANNELS CARD */}
        <div className="bg-[#121624] border border-[#1e293b] rounded-[24px] p-6 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-[#1e293b] pb-3">
            <h2 className="text-xs font-bold text-[#64748b] font-mono tracking-wider uppercase">
              {t.activeCycles}
            </h2>
            <div className="flex flex-wrap items-center gap-2 justify-between sm:justify-end">
              <div className="flex items-center gap-1.5 mr-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-pulse"></span>
                <span className="text-[10px] text-[#64748b] font-mono">{activeMeetings.length} active</span>
              </div>
              {activeMeetings.length > 0 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const allSelected = activeMeetings.every(m => selectedIds.includes(m.id));
                      if (allSelected) {
                        setSelectedIds(prev => prev.filter(id => !activeMeetings.map(m => m.id).includes(id)));
                      } else {
                        setSelectedIds(prev => Array.from(new Set([...prev, ...activeMeetings.map(m => m.id)])));
                      }
                    }}
                    className="text-[10px] bg-[#1e293b] hover:bg-[#1e293b]/80 border border-[#2e3d54] text-slate-300 font-bold px-2.5 py-1 rounded-lg transition font-mono cursor-pointer"
                  >
                    {activeMeetings.every(m => selectedIds.includes(m.id)) ? t.deselectAll : t.selectAll}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleExportToICS(activeMeetings, 'active_meetings.ics')}
                    className="flex items-center gap-1 text-[10px] bg-[#594dfc]/10 hover:bg-[#594dfc]/20 border border-[#594dfc]/20 hover:border-[#594dfc]/40 text-[#818cf8] font-bold px-2.5 py-1 rounded-lg transition font-mono cursor-pointer"
                    title="Export active to .ics file"
                  >
                    <Download size={11} />
                    <span>{t.exportAllICS}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {activeMeetings.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-500 italic">
              {t.noTimers}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Bulk action header bar */}
              {selectedIds.length > 0 && activeMeetings.some(m => selectedIds.includes(m.id)) && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#1e1b4b]/60 border border-[#4f46e5]/40 rounded-xl p-3 mb-2 animate-fadeIn">
                  <div className="flex items-center gap-2 text-xs text-indigo-200">
                    <span className="bg-[#594dfc] text-white px-2 py-0.5 rounded-md font-bold font-mono text-[10px]">
                      {selectedIds.filter(id => activeMeetings.some(am => am.id === id)).length}
                    </span>
                    <span>{t.bulkSelected}</span>
                    <button 
                      type="button" 
                      onClick={() => setSelectedIds(prev => prev.filter(id => !activeMeetings.some(am => am.id === id)))} 
                      className="text-[11px] text-[#a5b4fc] hover:text-white underline ml-2 transition cursor-pointer"
                    >
                      {t.clearSelection}
                    </button>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleBulkToggleDone}
                      className="flex items-center gap-1 text-[11px] bg-[#10b981]/20 hover:bg-[#10b981]/30 border border-[#10b981]/30 text-emerald-300 font-semibold px-3 py-1 bg-[#10b981]/10 rounded-lg transition cursor-pointer"
                    >
                      <Check size={12} />
                      <span>{t.bulkMarkDone}</span>
                    </button>
                    
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      className="flex items-center gap-1 text-[11px] bg-[#ef4444]/20 hover:bg-[#ef4444]/30 border border-[#ef4444]/30 text-rose-300 font-semibold px-3 py-1 bg-rose-950/20 rounded-lg transition cursor-pointer"
                    >
                      <Trash2 size={12} />
                      <span>{t.bulkDelete}</span>
                    </button>
                  </div>
                </div>
              )}

              {activeMeetings.map((meet) => {
                // Parse and format dates
                let triggerMs = 0;
                let actualMs = 0;

                if (meet.dateTime instanceof Timestamp) {
                  triggerMs = meet.dateTime.toMillis();
                } else if (meet.dateTime) {
                  triggerMs = new Date(meet.dateTime).getTime();
                }

                if (meet.actualMeetingTime instanceof Timestamp) {
                  actualMs = meet.actualMeetingTime.toMillis();
                } else if (meet.actualMeetingTime) {
                  actualMs = new Date(meet.actualMeetingTime).getTime();
                } else {
                  actualMs = triggerMs; // fallback
                }

                const diffSeconds = Math.ceil((triggerMs - currentTime.getTime()) / 1000);
                const isOverdue = diffSeconds < 0;

                const actualDateObj = new Date(actualMs);
                const triggerDateObj = new Date(triggerMs);

                const isSelected = selectedIds.includes(meet.id);

                return (
                  <div 
                    key={meet.id} 
                    className={`p-4 bg-[#0a0c13] border rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-all ${
                      isSelected
                        ? 'border-[#594dfc] bg-[#121124] shadow-[0_0_12px_rgba(89,77,252,0.15)]'
                        : meet.done 
                        ? 'opacity-60 border-slate-800 bg-[#07090e]' 
                        : 'border-[#1e293b] hover:border-[#594dfc]/40'
                    }`}
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="pt-0.5 flex-shrink-0">
                        <input 
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectToggle(meet.id)}
                          className="w-4 h-4 rounded border-[#2e3c54] bg-[#0c101b] text-[#594dfc] focus:ring-[#594dfc] focus:ring-offset-0 cursor-pointer accent-[#594dfc]"
                        />
                      </div>
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-1.5 h-1.5 rounded-full ${meet.done ? 'bg-slate-600' : 'bg-[#594dfc]'}`}></span>
                          <h4 className={`font-semibold text-xs ${meet.done ? 'text-slate-500 line-through' : 'text-[#eceff4]'}`}>{meet.title}</h4>
                        </div>
                        
                        {meet.description && (
                          <p className={`text-[11px] line-clamp-2 max-w-sm ml-1 leading-relaxed ${meet.done ? 'text-slate-600 line-through' : 'text-slate-400'}`}>
                            {meet.description}
                          </p>
                        )}

                        {meet.tags && meet.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 ml-1 my-1.5">
                            {meet.tags.map((tg: string) => {
                              let colors = 'bg-slate-500/10 text-slate-400 border border-slate-500/20';
                              if (tg === 'Work') colors = 'bg-blue-500/10 text-blue-400 border border-blue-500/20';
                              else if (tg === 'Personal') colors = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
                              else if (tg === 'Urgent') colors = 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
                              else if (tg === 'Important') colors = 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
                              
                              let label = tg;
                              if (tg === 'Work') label = t.tagWork;
                              else if (tg === 'Personal') label = t.tagPersonal;
                              else if (tg === 'Urgent') label = t.tagUrgent;
                              else if (tg === 'Important') label = t.tagImportant;

                              return (
                                <span key={tg} className={`px-2 py-0.5 rounded-[5px] text-[9px] font-bold font-sans tracking-wide uppercase ${colors}`}>
                                  {label}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500 ml-1 font-mono">
                          <div className="flex items-center gap-1">
                            <Clock size={11} />
                            <span>{actualDateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({actualDateObj.toLocaleDateString()})</span>
                          </div>
                          {meet.chimeSound && (
                            <div className="flex items-center gap-1 bg-white/5 px-1.5 py-0.5 rounded text-slate-400">
                              <Volume2 size={10} />
                              <span>{meet.chimeSound}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-end gap-2 justify-between border-t sm:border-0 border-white/5 pt-2 sm:pt-0">
                      
                      {/* Live Counter badging */}
                      {meet.done ? (
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-[#10b981]/10 border border-[#10b981]/20 text-[#10b981]/85 uppercase font-mono">
                          {t.statusDone}
                        </span>
                      ) : meet.notified ? (
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-[#10b981]/15 border border-[#10b981]/30 text-[#10b981] uppercase font-mono">
                          {t.statusSent}
                        </span>
                      ) : isOverdue ? (
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-[#ffb86c]/15 border border-[#ffb86c]/30 text-[#ffb86c] uppercase font-mono">
                          {t.statusLapsed}
                        </span>
                      ) : (
                        <div className="text-right">
                          <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-[#fbbf24]/15 border border-[#fbbf24]/30 text-[#fbbf24] uppercase font-mono animate-pulse">
                            {t.statusArmed}
                          </span>
                          <p className="text-[9px] text-slate-400 font-mono mt-0.5">
                            {t.startsIn} {diffSeconds > 60 ? `${Math.ceil(diffSeconds / 60)}${t.min}` : `${diffSeconds}${t.sec}`}
                          </p>
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {meet.meetingUrl && (
                          <a 
                            href={meet.meetingUrl} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="p-1 px-2 border border-[#594dfc]/20 hover:border-[#594dfc]/50 text-[#38bdf8] hover:text-white transition rounded-md text-[10px] font-bold font-sans flex items-center gap-1"
                          >
                            <ExternalLink size={10} />
                            <span>{t.joinRoom}</span>
                          </a>
                        )}

                        {/* Snooze Button */}
                        {!meet.done && (
                          <button
                            type="button"
                            onClick={() => handleSnooze(meet)}
                            className="p-1 px-2 bg-[#121624] hover:bg-[#fbbf24]/10 border border-[#1e293b] hover:border-[#fbbf24]/35 text-slate-400 hover:text-[#fbbf24] transition rounded-md text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                            title="Snooze 5 Minutes"
                          >
                            <Clock size={11} className="text-[#fbbf24]/80" />
                            <span>{t.snoozeLabel}</span>
                          </button>
                        )}

                        {/* Quick Done/Reopen Button */}
                        <button
                          type="button"
                          onClick={() => handleToggleDone(meet)}
                          className={`p-1 px-2 border transition rounded-md text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                            meet.done 
                              ? 'bg-slate-800/25 hover:bg-slate-800/50 border-slate-800 text-slate-400 hover:text-slate-200'
                              : 'bg-[#121624] hover:bg-[#10b981]/15 border-[#1e293b] hover:border-[#10b981]/30 text-slate-400 hover:text-[#10b981]'
                          }`}
                          title={meet.done ? "Reopen Reminding Loop" : "Quick Mark as Done"}
                        >
                          <Check size={11} className={meet.done ? "text-slate-500" : "text-[#10b981]/80"} />
                          <span>{meet.done ? t.reopenLabel : t.doneLabel}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleExportToICS([meet], `${meet.title || 'meeting'}.ics`)}
                          className="p-1 px-1.5 bg-[#121624] hover:bg-[#818cf8]/10 border border-[#1e293b] hover:border-[#818cf8]/30 text-slate-500 hover:text-[#818cf8] transition rounded-md cursor-pointer flex items-center justify-center gap-1"
                          title="Export to .ics file"
                        >
                          <Download size={11} />
                          <span className="sr-only sm:not-sr-only text-[9px] font-mono font-bold">{t.exportICS}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEditInit(meet)}
                          className="p-1 px-1.5 bg-[#121624] hover:bg-[#38bdf8]/10 border border-[#1e293b] hover:border-[#38bdf8]/30 text-slate-500 hover:text-[#38bdf8] transition rounded-md cursor-pointer"
                          title="Edit"
                        >
                          <Pencil size={12} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDisarmLoop(meet.id)}
                          className="p-1 px-1.5 bg-[#1a111b] hover:bg-[#ff5555]/10 border border-[#1e293b] hover:border-[#ff5555]/30 text-slate-500 hover:text-[#ff5555] transition rounded-md cursor-pointer"
                          title="Disarm"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* HISTORY & ARCHIVE SECTION */}
        <div className="bg-[#121624] border border-[#1e293b] rounded-[24px] p-6 shadow-2xl mt-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 border-b border-[#1e293b] pb-3">
            <div>
              <h2 className="text-xs font-bold text-[#64748b] font-mono tracking-wider uppercase flex items-center gap-2">
                <Archive size={14} className="text-[#818cf8]" />
                {t.historyTitle}
              </h2>
              <p className="text-[10px] text-slate-500 font-sans mt-0.5">
                {t.historySectionDesc}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-[#64748b] font-mono bg-white/5 border border-white/10 px-2 py-0.5 rounded-md">
                {historyMeetings.length} archived
              </span>
            </div>
          </div>

          {historyMeetings.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-600 italic font-sans">
              {t.noHistory}
            </div>
          ) : (
            <div className="space-y-3">
              {historyMeetings.map((meet) => {
                let actualMs = 0;
                let triggerMs = 0;
                let completedMs = 0;

                if (meet.dateTime instanceof Timestamp) {
                  triggerMs = meet.dateTime.toMillis();
                } else if (meet.dateTime) {
                  triggerMs = new Date(meet.dateTime).getTime();
                }

                if (meet.actualMeetingTime instanceof Timestamp) {
                  actualMs = meet.actualMeetingTime.toMillis();
                } else if (meet.actualMeetingTime) {
                  actualMs = new Date(meet.actualMeetingTime).getTime();
                } else {
                  actualMs = triggerMs;
                }

                if (meet.completedAt instanceof Timestamp) {
                  completedMs = meet.completedAt.toMillis();
                } else if (meet.completedAt) {
                  completedMs = new Date(meet.completedAt).getTime();
                } else {
                  completedMs = actualMs;
                }

                const actualDateObj = new Date(actualMs);
                const completedDateObj = new Date(completedMs);

                return (
                  <div 
                    key={meet.id} 
                    className="p-4 bg-[#0a0c13]/55 border border-[#1e293b]/70 hover:border-[#1e293b] rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 transition-all opacity-85"
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="pt-1 flex-shrink-0">
                        <Check size={14} className="text-emerald-500" />
                      </div>
                      <div className="space-y-1 flex-1 min-w-0">
                        <h4 className="font-semibold text-xs text-slate-400 line-through">
                          {meet.title}
                        </h4>
                        
                        {meet.description && (
                          <p className="text-[11px] line-clamp-1 max-w-sm text-slate-500 leading-relaxed font-sans">
                            {meet.description}
                          </p>
                        )}

                        {meet.tags && meet.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 my-1.5 opacity-60">
                            {meet.tags.map((tg: string) => {
                              let colors = 'bg-slate-500/10 text-slate-400 border border-slate-500/20';
                              if (tg === 'Work') colors = 'bg-blue-500/10 text-blue-400 border border-blue-500/20';
                              else if (tg === 'Personal') colors = 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
                              else if (tg === 'Urgent') colors = 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
                              else if (tg === 'Important') colors = 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
                              
                              let label = tg;
                              if (tg === 'Work') label = t.tagWork;
                              else if (tg === 'Personal') label = t.tagPersonal;
                              else if (tg === 'Urgent') label = t.tagUrgent;
                              else if (tg === 'Important') label = t.tagImportant;

                              return (
                                <span key={tg} className={`px-2 py-0.5 rounded-[5px] text-[9px] font-bold font-sans tracking-wide uppercase ${colors}`}>
                                  {label}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500 font-mono">
                          <div className="flex items-center gap-1">
                            <Clock size={11} className="text-slate-600" />
                            <span>
                              Org: {actualDateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({actualDateObj.toLocaleDateString()})
                            </span>
                          </div>
                          <div className="font-sans text-[10px] text-slate-500 bg-white/5 px-1.5 py-0.5 rounded border border-white/5">
                            Done: {completedDateObj.toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 justify-end">
                      {/* Restore Loop Button */}
                      <button
                        type="button"
                        onClick={() => handleRestore(meet.id)}
                        className="px-2.5 py-1.5 bg-[#121624] hover:bg-[#818cf8]/15 border border-[#1e293b] hover:border-[#818cf8]/35 text-[#818cf8] hover:text-white transition rounded-lg text-[10px] font-semibold flex items-center gap-1 cursor-pointer font-sans"
                        title="Restore Loop to Active reminders"
                      >
                        <RotateCcw size={11} />
                        <span>{t.restore}</span>
                      </button>

                      {/* Permanent Delete Button */}
                      <button
                        type="button"
                        onClick={() => handlePermanentDelete(meet.id)}
                        className="p-1.5 bg-[#1a111b] hover:bg-[#ff5555]/15 border border-[#1e293b] hover:border-[#ff5555]/30 text-[#ff5555] hover:text-white transition rounded-lg cursor-pointer"
                        title="Delete Permanently"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
