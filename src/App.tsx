import React, { useState, useEffect, useRef } from 'react';
import { 
  Bell, 
  BellRing, 
  Calendar, 
  Clock, 
  Lock, 
  Music, 
  Plus, 
  Radio, 
  CheckCircle, 
  AlertTriangle, 
  Trash2, 
  User, 
  UserCheck, 
  Volume2, 
  VolumeX, 
  Zap,
  Info,
  ShieldCheck,
  Server
} from 'lucide-react';
import { auth, db } from './firebase';
import { 
  signInAnonymously, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  orderBy, 
  onSnapshot, 
  deleteDoc, 
  doc, 
  Timestamp 
} from 'firebase/firestore';

export default function App() {
  // Auth state
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  // Forms
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingTime, setMeetingTime] = useState('');
  const [meetingUrl, setMeetingUrl] = useState('https://meet.google.com/abc-defg-hij');
  const [importance, setImportance] = useState<'high' | 'standard'>('high');
  const [category, setCategory] = useState<'Personal' | 'Work' | 'Urgent'>('Work');

  // App list and triggers
  const [meetings, setMeetings] = useState<any[]>([]);
  const [pushStatus, setPushStatus] = useState<'unsupported' | 'prompt' | 'granted' | 'denied'>('prompt');
  const [subscriptionActive, setSubscriptionActive] = useState(false);
  const [submittingMeeting, setSubmittingMeeting] = useState(false);
  const [testPushLoading, setTestPushLoading] = useState(false);

  // Audio system state
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [logMessages, setLogMessages] = useState<string[]>([]);
  
  // Realtime clock
  const [currentTime, setCurrentTime] = useState(new Date());

  // Log message helper
  const addLog = (msg: string) => {
    const stamp = new Date().toLocaleTimeString();
    setLogMessages(prev => [`[${stamp}] ${msg}`, ...prev.slice(0, 14)]);
  };

  // Sync real-time clock
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (userData) => {
      setUser(userData);
      setLoadingAuth(false);
      if (userData) {
        addLog(`Authenticated successfully. UID: ${userData.uid.substring(0, 8)}...`);
      } else {
        addLog('Discovered unauthenticated session. Sign in below.');
      }
    });
    return unsubscribe;
  }, []);

  // Web Push Feature & Permission Detection on load
  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      setPushStatus('unsupported');
      addLog('Web Push/Service Worker is unsupported in this browser engine.');
      return;
    }

    const permission = Notification.permission;
    if (permission === 'granted') {
      setPushStatus('granted');
    } else if (permission === 'denied') {
      setPushStatus('denied');
    } else {
      setPushStatus('prompt');
    }

    // Register PWA service worker explicitly
    navigator.serviceWorker.register('/sw.js')
      .then((reg) => {
        addLog('PWA Service Worker registered successfully.');
        // Verify active registration status
        reg.active && addLog('Service Worker push daemon is active.');
      })
      .catch((err) => {
        addLog(`Service Worker registration failed: ${err.message}`);
      });
  }, []);

  // Listen to messages from our service worker
  useEffect(() => {
    const handleSWMessage = (event: MessageEvent) => {
      const data = event.data;
      if (data && data.type === 'TRIGGER_ALARM_SOUND') {
        addLog(`📢 Notification Received: "${data.title}" - Playing alarm cascade...`);
        playSynthBeep(data.importance || 'high');
      }
      if (data && data.type === 'RE_SCHEDULE_SNOOZE') {
        addLog(`⏰ Snooze requested for ${data.meetingUrl || 'meeting'}`);
        // Create a fast 5 seconds snooze test
        triggerFastSnooze(data.meetingUrl);
      }
    };

    navigator.serviceWorker.addEventListener('message', handleSWMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSWMessage);
  }, [audioUnlocked]);

  // Load user meetings from Firestore under Strict Data Isolation (only owner meets)
  useEffect(() => {
    if (!user) {
      setMeetings([]);
      return;
    }

    addLog('Connecting Firestore datastream. Respecting Data Isolation...');
    
    // Strict query filtering by currently authenticated user's ID
    const q = query(
      collection(db, 'meetings'),
      where('userId', '==', user.uid),
      orderBy('dateTime', 'asc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const meetingsData: any[] = [];
      snapshot.forEach((doc) => {
        meetingsData.push({ id: doc.id, ...doc.data() });
      });
      setMeetings(meetingsData);
      addLog(`Synchronized ${meetingsData.length} meeting alerts from secured Firestore compartment.`);
    }, (error) => {
      addLog(`Firestore Sync Error: ${error.message} (Is security rules active?)`);
    });

    return unsubscribe;
  }, [user]);

  // Audio Pre-Unlocking Trigger (unblocks browser autopilot restricts)
  const unlockAudioContext = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      setAudioUnlocked(true);
      addLog('🔊 HTML5 Audio Buffer Pre-Unlocked. Alarm streams can play in background!');
      
      // Play brief high-fidelity tune to verify unmasked access
      playSynthBeep('standard');
    } catch (e) {
      addLog(`Audio Context init failed: ${e}`);
    }
  };

  // Play custom synthesized dual-tone meeting alert
  const playSynthBeep = (importanceType: 'high' | 'standard' = 'high') => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      const osc1 = audioCtx.createOscillator();
      const osc2 = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(importanceType === 'high' ? 880 : 440, audioCtx.currentTime); // Pitch A5 or A4
      
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(importanceType === 'high' ? 1200 : 550, audioCtx.currentTime); // Harmony

      // Double-pulse sound loop
      gainNode.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 1.5);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      osc1.start();
      osc2.start();
      osc1.stop(audioCtx.currentTime + 1.5);
      osc2.stop(audioCtx.currentTime + 1.5);
    } catch (e) {
      console.warn("Autoplay blocked beep execution: User has not interacted:", e);
    }
  };

  // Mock / Anonymous fast login
  const handleAnonymousSignIn = async () => {
    try {
      setLoadingAuth(true);
      await signInAnonymously(auth);
    } catch (e: any) {
      addLog(`Authentication failed: ${e.message}`);
      setLoadingAuth(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      addLog('Signed out. Data compartment locked.');
    } catch (e: any) {
      addLog(`Sign out failed: ${e.message}`);
    }
  };

  // Request & register Web Push subscriptions with backend
  const subscribeToPushNotifications = async () => {
    if (pushStatus === 'unsupported') return;

    try {
      addLog('Requesting notification system approval...');
      const permission = await Notification.requestPermission();
      
      if (permission === 'denied') {
        setPushStatus('denied');
        addLog('Notification permission denied by user. Push alerts disabled.');
        return;
      }

      setPushStatus('granted');
      addLog('Notification approval granted contextually!');

      const registration = await navigator.serviceWorker.ready;
      
      // Fetch dynamic VAPID key from Node express backend
      const keyResponse = await fetch('/api/vapid-public-key');
      const { publicKey } = await keyResponse.json();
      
      if (!publicKey) {
        throw new Error("Public VAPID key was not returned by server.");
      }

      addLog('Generating secure Web Push Subscription credentials...');
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey)
      });

      // Submit push credentials to Express backend
      addLog('Registering subscription keys with Firebase/Express cluster...');
      const registerRes = await fetch('/api/register-subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth: user ? { uid: user.uid } : null,
          subscription: subscription
        })
      });

      if (registerRes.ok) {
        setSubscriptionActive(true);
        addLog('💚 Push Synchronization Active! System armed and ready.');
      } else {
        addLog('Failed to save subscription details on Push Server.');
      }

    } catch (err: any) {
      addLog(`Failed to establish push credentials: ${err.message}`);
      console.error(err);
    }
  };

  // Helper helper base64 mapping
  function urlBase64ToUint8Array(base64String: string) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
      .replace(/\-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  // Submit new meeting checklist item
  const handleCreateMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!meetingTitle || !meetingTime) {
      alert("Please provide a meeting title and date/time.");
      return;
    }

    try {
      setSubmittingMeeting(true);
      addLog(`Scheduling alert: "${meetingTitle}"...`);

      // Write strictly with Current User's authenticated UID (Respected "Data Isolation")
      await addDoc(collection(db, 'meetings'), {
        userId: user.uid,
        title: meetingTitle,
        dateTime: Timestamp.fromDate(new Date(meetingTime)),
        meetingUrl: meetingUrl,
        importance: importance,
        category: category,
        notified: false,
        serverSecretToken: "cron-secret-meeting-reminder-token-938fd82348",
        createdAt: Timestamp.now()
      });

      setMeetingTitle('');
      setMeetingTime('');
      setCategory('Work');
      addLog(`Success! Saved and secured "${meetingTitle}".`);
    } catch (err: any) {
      addLog(`Schedule Failure: ${err.message}`);
    } finally {
      setSubmittingMeeting(false);
    }
  };

  // Quick Scheduler - Set meeting 1 minute from now for testing cron polling
  const scheduleQuickTestMeeting = async () => {
    if (!user) return;
    
    const oneSecsInFuture = new Date(Date.now() + 65 * 1000); // 1 min 5 seconds from now
    // format to local datetime string (YYYY-MM-DDTHH:MM)
    const offset = oneSecsInFuture.getTimezoneOffset();
    const localTime = new Date(oneSecsInFuture.getTime() - (offset * 60 * 1000));
    const formatted = localTime.toISOString().slice(0, 16);

    setMeetingTitle('⚡ Live System Verification');
    setMeetingTime(formatted);
    setImportance('high');
    addLog('Pre-loaded test event (Starts in ~1 minute). Hit [Schedule Meeting Alert] below!');
  };

  // Trigger active manual test push notification
  const sendTestPushNotification = async () => {
    if (!user) {
      alert("Please authenticate to secure pushing.");
      return;
    }
    try {
      setTestPushLoading(true);
      addLog('Requesting system validation telemetry push...');
      
      const response = await fetch('/api/trigger-test-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth: { uid: user.uid },
          payload: {
            title: '⚡ Instant Alarm Test',
            body: 'If you hear a tone and see this card, your background channel is 100% functional!',
            importance: 'high',
            meetingUrl: meetingUrl
          }
        })
      });

      const result = await response.json();
      if (response.ok) {
        addLog(`Push dispatched! Recipients: ${result.recipients}. Successes: ${result.successes}.`);
      } else {
        addLog(`Push trigger failed: ${result.error || 'Unknown error'}`);
        if (result.resolutions) {
          result.resolutions.forEach((res: string) => addLog(`👉 Action Needed: ${res}`));
        }
      }
    } catch (err: any) {
      addLog(`Telemetry Dispatch Error: ${err.message}`);
    } finally {
      setTestPushLoading(false);
    }
  };

  // Client-side quick snooze test generator
  const triggerFastSnooze = (url: string) => {
    if (!user) return;
    addLog(`Creating snooze instance in 10 seconds for testing...`);
    setTimeout(async () => {
      try {
        await addDoc(collection(db, 'meetings'), {
          userId: user.uid,
          title: '⏰ Snoozed Reminder Alarm',
          dateTime: Timestamp.fromDate(new Date(Date.now() + 62 * 1000)), // Starts in 1 minute
          meetingUrl: url,
          importance: 'standard',
          category: 'Work',
          notified: false,
          serverSecretToken: "cron-secret-meeting-reminder-token-938fd82348",
          createdAt: Timestamp.now()
        });
        addLog('Active alarm re-queued and stored.');
      } catch (e: any) {
        console.error(e);
      }
    }, 10000);
  };

  // Terminate meeting records from dashboard
  const handleDeleteMeeting = async (meetingId: string) => {
    try {
      addLog(`Revoking meeting tracking ID: ${meetingId}`);
      await deleteDoc(doc(db, 'meetings', meetingId));
      addLog('Record purged.');
    } catch (err: any) {
      addLog(`Failed to delete record: ${err.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d0f14] text-[#eceff4] font-sans selection:bg-[#3b82f6]/30">
      
      {/* Upper Navigation Rail */}
      <header className="border-b border-[#1e2330] bg-[#10131c]/90 sticky top-0 z-40 backdrop-blur-md px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-[#fbbf24]/10 p-2 rounded-lg border border-[#fbbf24]/20">
            <BellRing className="w-6 h-6 text-[#fbbf24]" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">PWA Alarm Cluster</h1>
            <p className="text-xs text-[#6272a4] font-mono">Platform v2.4 | OS-Level Background Dispatcher</p>
          </div>
        </div>

        {/* Dynamic UTC & Local Clock indicators */}
        <div className="hidden md:flex items-center gap-6 font-mono text-xs border border-[#1e2330] rounded-xl px-4 py-2 bg-[#0c0e14]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#10b981] animate-pulse"></span>
            <span className="text-[#6272a4]">CRON ENGINE:</span>
            <span className="text-[#a0aec0]">15s POLL RATE</span>
          </div>
          <div className="h-4 w-px bg-[#1e2330]"></div>
          <div className="flex items-center gap-2">
            <span className="text-[#6272a4]">LOCAL:</span>
            <span className="text-[#e2e8f0] font-bold">{currentTime.toLocaleTimeString()}</span>
          </div>
        </div>

        {/* Quick Auth Profile Badge */}
        <div>
          {loadingAuth ? (
            <div className="w-8 h-8 rounded-full border-2 border-t-transparent border-[#fbbf24] animate-spin"></div>
          ) : user ? (
            <div className="flex items-center gap-3 bg-[#1e2330] px-4 py-2 rounded-xl border border-[#2e3440]">
              <div className="w-2 h-2 rounded-full bg-[#10b981]"></div>
              <span className="text-xs font-mono text-[#a0aec0]">ID: {user.uid.substring(0, 5)}...</span>
              <button 
                onClick={handleSignOut}
                className="text-xs text-[#ff5555] hover:underline cursor-pointer ml-1"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={handleAnonymousSignIn}
              className="px-4 py-2 bg-gradient-to-r from-[#fbbf24] to-[#f59e0b] text-[#0d0f14] font-medium text-xs rounded-xl hover:opacity-90 transition flex items-center gap-2 cursor-pointer shadow-lg shadow-[#fbbf24]/10"
            >
              <UserCheck className="w-4 h-4" /> Quick Sandbox Login
            </button>
          )}
        </div>
      </header>

      {/* Main Grid View */}
      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20">
        
        {/* Left Control Panel & Setup Guides (Span 4) */}
        <section className="lg:col-span-4 space-y-6">
          
          {/* Box 1: Sandbox Registration Status */}
          <div className="bg-[#10131c] border border-[#1e2330] rounded-2xl p-5 shadow-xl relative overflow-hidden">
            <div className="absolute right-0 top-0 w-24 h-24 bg-[#3b82f6]/5 rounded-bl-full pointer-events-none"></div>
            <h3 className="text-sm font-semibold text-[#8b9bb4] tracking-wide mb-3 uppercase font-mono flex items-center gap-2">
              <Radio className="w-4 h-4 text-[#3b82f6] animate-pulse" /> Signal Configuration
            </h3>

            {!user ? (
              <div className="text-center py-4 space-y-3">
                <p className="text-xs text-[#a0aec0]">Firestore and push configurations require an active secure sandbox session.</p>
                <button
                  onClick={handleAnonymousSignIn}
                  className="w-full py-2.5 bg-[#1b2130] border border-[#3b82f6]/30 text-[#3b82f6] text-xs font-semibold rounded-xl hover:bg-[#3b82f6]/10 transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <User size={14} /> Establish Sandbox Auth
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Push Status Card */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#6272a4]">Service Worker Status:</span>
                    <span className="text-[#10b981] font-bold">ACTIVE & MONITORING</span>
                  </div>
                  
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#6272a4]">Sys Message Access:</span>
                    {pushStatus === 'granted' ? (
                      <span className="text-[#10b981] font-bold">AUTHORIZED</span>
                    ) : pushStatus === 'denied' ? (
                      <span className="text-[#ff5555] font-bold">BLOCKED BY BROWSER</span>
                    ) : (
                      <span className="text-[#ffb86c] font-bold">AWAITING TRIGGER</span>
                    )}
                  </div>
                </div>

                <div className="h-px bg-[#1e2330]"></div>

                {/* Notification Registration Hooks */}
                <div className="space-y-2">
                  {(!subscriptionActive || pushStatus !== 'granted') ? (
                    <button
                      onClick={subscribeToPushNotifications}
                      className="w-full py-3 bg-[#3b82f6] hover:bg-[#2563eb] text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#3b82f6]/10 transition"
                    >
                      <Bell size={15} /> Authorize & Enable Push Notifications
                    </button>
                  ) : (
                    <div className="p-3 bg-[#10b981]/5 rounded-xl border border-[#10b981]/20 flex items-center gap-3">
                      <div className="p-1.5 bg-[#10b981]/15 rounded-lg text-[#10b981]">
                        <CheckCircle size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#10b981]">Push Reminder Active</p>
                        <p className="text-[10px] text-[#6272a4] font-mono">VAPID Endpoint Synced</p>
                      </div>
                    </div>
                  )}

                  {/* Test Push Trigger */}
                  <button
                    onClick={sendTestPushNotification}
                    disabled={testPushLoading}
                    className="w-full py-2.5 bg-[#1e2535] hover:bg-[#262f44] border border-[#2e374d] text-xs text-[#a0aec0] font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition disabled:opacity-50"
                  >
                    <Zap size={14} className="text-[#fbbf24]" />
                    {testPushLoading ? "Synchronizing Test..." : "Dispatch Instant Telemetry Push"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Box 2: Audio Autoplay Pre-Unlocker */}
          <div className="bg-[#10131c] border border-[#1e2330] rounded-2xl p-5 shadow-xl">
            <h3 className="text-sm font-semibold text-[#8b9bb4] tracking-wide mb-3 uppercase font-mono flex items-center gap-2">
              <Music className="w-4 h-4 text-[#fbbf24]" /> Autoplay Controller
            </h3>

            <div className="space-y-4">
              <p className="text-xs text-[#a0aec0] leading-relaxed">
                Browser policies **rigorously block sound autoplay** unless pre-unlocked via explicit click interaction. Unmute the context below so background meetings can toggle sound!
              </p>

              {audioUnlocked ? (
                <div className="p-3.5 bg-[#10b981]/5 rounded-xl border border-[#10b981]/20 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <Volume2 className="text-[#10b981] w-4 h-4" />
                    <span className="font-medium text-[#10b981]">Audio Engine Pre-Active</span>
                  </div>
                  <button 
                    onClick={() => playSynthBeep('standard')}
                    className="text-[10px] bg-[#1e2535] hover:bg-[#262f44] text-[#a0aec0] border border-[#2e374d] px-2 py-1 rounded cursor-pointer"
                  >
                    Repeat Tone
                  </button>
                </div>
              ) : (
                <button
                  onClick={unlockAudioContext}
                  className="w-full py-3 bg-[#fbbf24] hover:bg-[#f59e0b] text-[#0d0f14] font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer animate-pulse transition"
                >
                  <VolumeX size={15} /> Tune & Unmute Audio Alarm Beacon
                </button>
              )}

              <div className="bg-[#0c0e14] p-3 rounded-xl border border-[#1a1f2c] text-[10px] space-y-1 text-[#6272a4] leading-relaxed font-mono">
                <p className="text-white font-semibold">⚙️ Local Autoplay Bypass Status:</p>
                <p>• Hook: Active Web Audio API pipeline</p>
                <p>• Fallback: Vibrates OS PWA notifications</p>
                <p>• Background: SW broadcasts events to tab for playbacks</p>
              </div>
            </div>
          </div>

          {/* Box 3: Terminal Console Stream */}
          <div className="bg-[#080a11] border border-[#171b26] rounded-2xl p-4 shadow-inner">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold text-[#6272a4] uppercase font-mono tracking-wider">System Event Logging Node</span>
              <span className="text-[9px] font-mono text-[#a0aec0] bg-[#1a1e2a] px-1.5 py-0.5 rounded">Live Telemetry</span>
            </div>
            
            <div className="h-40 overflow-y-auto font-mono text-[10px] text-[#8190c0] space-y-1.5 pr-2 custom-scrollbar">
              {logMessages.length === 0 ? (
                <div className="text-center py-10 text-[#6272a4] italic">Stream idle. Scheduled operations stream output here...</div>
              ) : (
                logMessages.map((log, i) => (
                  <div key={i} className="leading-normal hover:text-white transition-all whitespace-pre-wrap">
                    {log}
                  </div>
                ))
              )}
            </div>
          </div>

        </section>

        {/* Right Active Dashboard Structure (Span 8) */}
        <section className="lg:col-span-8 space-y-6">
          
          {/* Alert Scheduler Form */}
          <div className="bg-[#10131c] border border-[#1e2330] rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4 border-b border-[#1e2330] pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#3b82f6]" />
                <h2 className="text-base font-semibold text-white">Create PWA Alert Schedule</h2>
              </div>
              <button
                type="button"
                onClick={scheduleQuickTestMeeting}
                disabled={!user}
                className="text-[10px] flex items-center gap-1 bg-[#fbbf24]/10 border border-[#fbbf24]/30 hover:bg-[#fbbf24]/20 text-[#fbbf24] font-semibold px-2 py-1 rounded cursor-pointer disabled:opacity-50"
              >
                <Clock size={11} /> Load Quick Test Event (+1m)
              </button>
            </div>

            <form onSubmit={handleCreateMeeting} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Column inputs */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#8b9bb4] mb-1 font-mono">Meeting Title / Topic</label>
                  <input
                    type="text"
                    value={meetingTitle}
                    onChange={(e) => setMeetingTitle(e.target.value)}
                    placeholder="Engineering Sync Call"
                    disabled={!user}
                    className="w-full bg-[#0d0f14] border border-[#1e2330] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#3b82f6] disabled:opacity-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#8b9bb4] mb-1 font-mono">Start Date & Time (Local)</label>
                  <input
                    type="datetime-local"
                    value={meetingTime}
                    onChange={(e) => setMeetingTime(e.target.value)}
                    disabled={!user}
                    className="w-full bg-[#0d0f14] border border-[#1e2330] rounded-xl px-3 py-2 text-xs text-white uppercase focus:outline-none focus:border-[#3b82f6] disabled:opacity-50"
                  />
                </div>
              </div>

              {/* Right Column inputs */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#8b9bb4] mb-1 font-mono">Action URL (Meeting Join Link)</label>
                  <input
                    type="url"
                    value={meetingUrl}
                    onChange={(e) => setMeetingUrl(e.target.value)}
                    placeholder="https://meet.google.com/..."
                    disabled={!user}
                    className="w-full bg-[#0d0f14] border border-[#1e2330] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#3b82f6] disabled:opacity-50"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#8b9bb4] mb-1 font-mono">Alert Urgency</label>
                    <select
                      value={importance}
                      onChange={(e) => setImportance(e.target.value as 'high' | 'standard')}
                      disabled={!user}
                      className="w-full bg-[#0d0f14] border border-[#1e2330] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#3b82f6] disabled:opacity-50"
                    >
                      <option value="high">🔥 Critical</option>
                      <option value="standard">💬 Standard</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#8b9bb4] mb-1 font-mono">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as 'Personal' | 'Work' | 'Urgent')}
                      disabled={!user}
                      className="w-full bg-[#0d0f14] border border-[#1e2330] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-[#3b82f6] disabled:opacity-50"
                    >
                      <option value="Work">💼 Work</option>
                      <option value="Personal">🏠 Personal</option>
                      <option value="Urgent">🚨 Urgent</option>
                    </select>
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={!user || submittingMeeting}
                      className="w-full py-2 bg-gradient-to-r from-[#3b82f6] to-[#60a5fa] hover:opacity-90 transition rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Plus size={14} /> Schedule
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>

          {/* Active Alarms Database Queue */}
          <div className="bg-[#10131c] border border-[#1e2330] rounded-2xl p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#fbbf24]" />
                <h2 className="text-base font-semibold text-white">Active Secures Database</h2>
              </div>
              <span className="text-xs text-[#6272a4] font-mono">{meetings.length} tracks registered</span>
            </div>

            {!user ? (
              <div className="text-center py-12 border border-dashed border-[#1e2330] rounded-xl bg-[#090b12] space-y-3">
                <p className="text-xs text-[#a0aec0]">Please connect with Sandbox Auth to display scheduled active items.</p>
              </div>
            ) : meetings.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-[#1e2330] rounded-xl bg-[#090b12] space-y-3">
                <p className="text-xs text-[#a0aec0]">No scheduled reminders found inside your user account compartment.</p>
                <p className="text-[10px] text-[#6272a4]">Click "Load Quick Test Event" to pre-load a 1-minute alert!</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1e2330] text-[10px] font-mono uppercase text-[#6272a4]">
                      <th className="py-3 px-2">Alarm Topic</th>
                      <th className="py-3 px-2">Scheduled Alert</th>
                      <th className="py-3 px-2">Urgency</th>
                      <th className="py-3 px-2">Dispatch Status</th>
                      <th className="py-3 px-2 text-right">Cleanup</th>
                    </tr>
                  </thead>
                  <tbody className="text-xs text-[#e5e9f0]">
                    {meetings.map((meet) => {
                      // Calculate seconds until meeting starts
                      let triggerMs = 0;
                      if (meet.dateTime instanceof Timestamp) {
                        triggerMs = meet.dateTime.toDate().getTime();
                      } else if (meet.dateTime) {
                        triggerMs = new Date(meet.dateTime).getTime();
                      }

                      const msDiff = triggerMs - currentTime.getTime();
                      const secondsLeft = Math.ceil(msDiff / 1000);
                      const isOverdue = secondsLeft < 0;

                      let timeString = "";
                      if (meet.dateTime instanceof Timestamp) {
                        timeString = meet.dateTime.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                      } else {
                        timeString = new Date(meet.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                      }

                      return (
                        <tr key={meet.id} className="border-b border-[#161a25]/60 hover:bg-[#151a27]/30 transition">
                          <td className="py-4 px-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-white">{meet.title}</p>
                              {meet.category && (
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider font-mono ${
                                  meet.category === 'Urgent' ? 'bg-[#ff5555]/10 border border-[#ff5555]/20 text-[#ff5555]' :
                                  meet.category === 'Personal' ? 'bg-[#50fa7b]/10 border border-[#50fa7b]/20 text-[#50fa7b]' :
                                  'bg-[#8be9fd]/10 border border-[#8be9fd]/20 text-[#8be9fd]'
                                }`}>
                                  {meet.category}
                                </span>
                              )}
                            </div>
                            <a 
                              href={meet.meetingUrl} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-[10px] text-[#3b82f6] hover:underline flex items-center gap-0.5 mt-0.5"
                            >
                              Join link (Google Meet) ↗
                            </a>
                          </td>
                          <td className="py-4 px-2 font-mono">
                            <p>{timeString}</p>
                            <p className="text-[10px] text-[#6272a4]">{new Date(triggerMs).toLocaleDateString()}</p>
                          </td>
                          <td className="py-4 px-2">
                            {meet.importance === 'high' ? (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#ff5555]/10 border border-[#ff5555]/20 text-[#ff5555]">
                                🔥 CRITICAL
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#3b82f6]/10 border border-[#3b82f6]/20 text-[#3b82f6]">
                                💬 STANDARD
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-2">
                            {meet.notified ? (
                              <span className="text-[#10b981] font-semibold text-[11px] flex items-center gap-1 font-mono">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]"></span> SENT
                              </span>
                            ) : isOverdue ? (
                              <span className="text-[#ffb86c] text-[11px] font-mono flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#ffb86c]"></span> LAPSED
                              </span>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="text-[#fbbf24] font-semibold text-[11px] flex items-center gap-1 font-mono animate-pulse">
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#fbbf24]"></span> ARMED
                                </span>
                                <p className="text-[9px] font-mono text-[#6272a4] italic">Starts in {secondsLeft}s</p>
                              </div>
                            )}
                          </td>
                          <td className="py-4 px-2 text-right">
                            <button
                              onClick={() => handleDeleteMeeting(meet.id)}
                              className="p-1.5 bg-[#1a1c22] hover:bg-[#ff5555]/10 text-[#6272a4] hover:text-[#ff5555] rounded-lg transition border border-[#232630] cursor-pointer"
                              title="Delete Reminder Record"
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Secure Firebase Data Isolation Architecture Board */}
          <div className="bg-[#10131c] border border-[#1e2330] rounded-2xl p-6 shadow-xl space-y-4">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#10b981]" />
              Secure Data Isolation Architecture
            </h2>
            
            <p className="text-xs text-[#a0aec0] leading-relaxed">
              To robustly quarantine schedule data and satisfy cloud multi-tenant isolates, each user gets partitioned directly. Firebase Security Rules protect access limits such that User B is entirely blocked from intercepting or viewing notifications owned by User A.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="bg-[#080a11] border border-[#131720] rounded-xl p-4 font-mono text-[10px] space-y-2">
                <div className="flex items-center justify-between text-white border-b border-[#131720] pb-2">
                  <span className="text-[9px] text-[#fbbf24] font-bold">📄 FIRESTORE SECURITY RULES</span>
                  <span className="text-[8px] bg-[#1a1e2a] px-1 rounded">Locked</span>
                </div>
                <div className="text-[#a0aec0] overflow-x-auto space-y-1">
                  <p className="text-[#6272a4]">// Matches secure meetings documents collection</p>
                  <p className="text-[#50fa7b]">match <span className="text-white">/meetings/{"{id}"}</span> {"{"}</p>
                  <p className="pl-4 text-[#ff79c6]">allow read, write: if</p>
                  <p className="pl-8 text-white">request.auth != null &&</p>
                  <p className="pl-8 text-[#f1fa8c]">(resource == null ||</p>
                  <p className="pl-8 text-[#f1fa8c]">resource.data.userId == request.auth.uid) &&</p>
                  <p className="pl-8 text-[#f1fa8c]">request.resource.data.userId == request.auth.uid;</p>
                  <p className="text-[#50fa7b]">{"}"}</p>
                </div>
              </div>

              <div className="bg-[#080a11] border border-[#131720] rounded-xl p-4 font-mono text-[10px] space-y-2">
                <div className="flex items-center justify-between text-white border-b border-[#131720] pb-2">
                  <span className="text-[9px] text-[#fbbf24] font-bold">📡 CORE SERVER METADATA COMPLIANCE</span>
                  <span className="text-[8px] bg-[#10b981]/10 text-[#10b981] px-1 rounded">Active</span>
                </div>
                <div className="text-[#a0aec0] text-xs space-y-2 leading-relaxed font-sans">
                  <p className="font-mono text-[10px] text-[#8b9bb4]">
                    ⚙️ <strong className="text-white">OS Push Service Level Agreement:</strong>
                  </p>
                  <p className="text-[11px]">
                    1. <strong className="text-white">RequireInteraction:</strong> Notifications on Android/iOS/Desktop stay fixed on-screen until dismissed.
                  </p>
                  <p className="text-[11px]">
                    2. <strong className="text-white">Service Worker Keep-alive:</strong> Browsers wake up background listeners when an encryption envelope payload reaches the VAPID target.
                  </p>
                  <p className="text-[11px]">
                    3. <strong className="text-white">Deduplication Tagging:</strong> Tags ensure notifications overwrite old schedules, keeping user alert systems clean.
                  </p>
                </div>
              </div>
            </div>
          </div>

        </section>

      </main>

    </div>
  );
}
