import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, getDocs, collection, setDoc } from "firebase/firestore";

const PORT = 3000;
const app = express();

// Configure body size limits to support base64 file uploads (PDF, Word, PPTX)
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Helper middleware for basic log
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

const DATABASE_FILE = path.join(process.cwd(), "data.json");

// Initialize Firebase
const firebaseConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
let dbFirestore: any = null;
let firebaseConfig: any = null;

// Try reading from environment variables first (ideal for Vercel/production)
if (process.env.FIREBASE_CONFIG) {
  try {
    firebaseConfig = JSON.parse(process.env.FIREBASE_CONFIG);
    console.log("[FIREBASE] Configuration detected from FIREBASE_CONFIG env variable.");
  } catch (err) {
    console.error("[FIREBASE] Failed to parse FIREBASE_CONFIG env variable:", err);
  }
} else if (process.env.FIREBASE_PROJECT_ID || process.env.FIREBASE_API_KEY) {
  firebaseConfig = {
    projectId: process.env.FIREBASE_PROJECT_ID,
    appId: process.env.FIREBASE_APP_ID,
    firestoreDatabaseId: process.env.FIREBASE_FIRESTORE_DATABASE_ID || "default",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    apiKey: process.env.FIREBASE_API_KEY,
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
  };
  console.log("[FIREBASE] Configuration detected from individual FIREBASE_* env variables.");
} else if (fs.existsSync(firebaseConfigPath)) {
  try {
    firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf-8"));
    console.log("[FIREBASE] Configuration detected from firebase-applet-config.json file.");
  } catch (err) {
    console.error("[FIREBASE] Error reading firebase-applet-config.json:", err);
  }
}

if (firebaseConfig) {
  try {
    const firebaseApp = initializeApp(firebaseConfig);
    dbFirestore = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId || "default");
    console.log("[FIREBASE] Initialized successfully with Database ID:", firebaseConfig.firestoreDatabaseId || "default");
  } catch (err) {
    console.error("[FIREBASE] Error initializing Firebase App:", err);
  }
} else {
  console.log("[FIREBASE] No configuration found. Skipping Firebase initialization.");
}

// Structure of our JSON database
interface User {
  nip: string;
  nama: string;
  role: "admin" | "peserta" | "komite_talenta";
  password?: string;
}

interface Theme {
  targetNip: string;
  targetNama: string;
  theme: string;
  duration: number; // in minutes
  guideFileName?: string;
  guideFileData?: string; // base64 string
}

interface TimerState {
  nip: string;
  status: "belum_mulai" | "menulis" | "selesai";
  startTime?: string; // ISO string
  endTime?: string; // ISO string
}

interface Submission {
  nip: string;
  nama: string;
  type: "policy_brief" | "paparan";
  filename: string;
  fileData: string; // base64
  uploadedAt: string; // ISO string
  driveFileId?: string;
  driveFileUrl?: string;
}

interface ScoreComponent {
  [key: string]: number;
}

interface Evaluation {
  id: string; // e.g., "nip-evaluatorNip-stage"
  candidateNip: string;
  candidateNama: string;
  evaluatorNip: string;
  evaluatorNama: string;
  stage: "policy_brief" | "paparan" | "wawancara";
  scores: ScoreComponent;
  notes: string;
  updatedAt: string;
}

interface GoogleConfig {
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  folderId?: string;
  isConnected?: boolean;
}

interface Database {
  users: User[];
  themes: Theme[];
  timers: TimerState[];
  submissions: Submission[];
  evaluations: Evaluation[];
  googleConfig?: GoogleConfig;
}

// Initial seeding of database
const initialData: Database = {
  users: [
    { nip: "12345", nama: "Admin Kepegawaian Basarnas", role: "admin", password: "password123" },
    { nip: "19910101", nama: "Budi Santoso, S.ST.", role: "peserta", password: "peserta123" },
    { nip: "19920202", nama: "Andi Wijaya, M.Tr.AP.", role: "peserta", password: "peserta123" },
    { nip: "19930303", nama: "Siti Rahmawati, S.Sos.", role: "peserta", password: "peserta123" },
    { nip: "pimpinan1", nama: "Drs. Heri Suryono (Penilai Utama)", role: "komite_talenta", password: "pimpinan123" },
    { nip: "pimpinan2", nama: "Marsma TNI Wahyu A. (Penilai Ahli)", role: "komite_talenta", password: "pimpinan123" },
  ],
  themes: [
    {
      targetNip: "19910101",
      targetNama: "Budi Santoso, S.ST.",
      theme: "Strategi Penguatan Sinergitas Operasi SAR Gabungan di Wilayah Perairan Timur Indonesia",
      duration: 120,
    },
    {
      targetNip: "19920202",
      targetNama: "Andi Wijaya, M.Tr.AP.",
      theme: "Pemanfaatan Teknologi Kecerdasan Buatan (AI) untuk Optimasi Respon Time Penyelamatan Kebencanaan",
      duration: 90,
    }
  ],
  timers: [],
  submissions: [],
  evaluations: [],
  googleConfig: {
    isConnected: false
  }
};

// Database utility helper functions
function readDb(): Database {
  try {
    if (!fs.existsSync(DATABASE_FILE)) {
      fs.writeFileSync(DATABASE_FILE, JSON.stringify(initialData, null, 2), "utf-8");
      return initialData;
    }
    const data = fs.readFileSync(DATABASE_FILE, "utf-8");
    const parsed = JSON.parse(data) as Database;
    let changed = false;
    if (parsed.users) {
      parsed.users = parsed.users.map((u) => {
        if ((u.role as string) === "pimpinan") {
          u.role = "komite_talenta";
          changed = true;
        }
        return u;
      });
    }
    if (changed) {
      fs.writeFileSync(DATABASE_FILE, JSON.stringify(parsed, null, 2), "utf-8");
    }
    return parsed;
  } catch (error) {
    console.error("Error reading database file, resetting to initial state", error);
    return initialData;
  }
}

async function syncToFirestore(db: Database) {
  if (!dbFirestore) return;
  try {
    // Sync users
    for (const u of db.users) {
      await setDoc(doc(dbFirestore, "users", u.nip), u);
    }
    // Sync themes
    for (const t of db.themes) {
      await setDoc(doc(dbFirestore, "themes", t.targetNip), t);
    }
    // Sync timers
    for (const tm of db.timers) {
      await setDoc(doc(dbFirestore, "timers", tm.nip), tm);
    }
    // Sync submissions
    for (const s of db.submissions) {
      await setDoc(doc(dbFirestore, "submissions", `${s.nip}_${s.type}`), s);
    }
    // Sync evaluations
    for (const ev of db.evaluations) {
      await setDoc(doc(dbFirestore, "evaluations", ev.id), ev);
    }
    // Sync googleConfig
    if (db.googleConfig) {
      await setDoc(doc(dbFirestore, "googleConfig", "main"), db.googleConfig);
    }
  } catch (err) {
    console.error("Firestore sync write failed:", err);
  }
}

async function initializeFirebaseSync() {
  if (!dbFirestore) {
    console.log("[FIREBASE] Firestore is not initialized, skipping sync.");
    return;
  }

  try {
    console.log("[FIREBASE] Syncing database with Firestore...");
    const db = readDb();

    // Check if Firestore is empty by getting users
    const usersSnapshot = await getDocs(collection(dbFirestore, "users"));
    
    if (usersSnapshot.empty) {
      console.log("[FIREBASE] Firestore is empty. Seeding with current database data...");
      await syncToFirestore(db);
      console.log("[FIREBASE] Seeding completed.");
    } else {
      console.log("[FIREBASE] Found existing data in Firestore. Merging/restoring local data...");
      const restoredDb: Database = {
        users: [],
        themes: [],
        timers: [],
        submissions: [],
        evaluations: []
      };

      // Restoring Users
      const usersSnap = await getDocs(collection(dbFirestore, "users"));
      usersSnap.forEach(d => restoredDb.users.push(d.data() as User));

      // Restoring Themes
      const themesSnap = await getDocs(collection(dbFirestore, "themes"));
      themesSnap.forEach(d => restoredDb.themes.push(d.data() as Theme));

      // Restoring Timers
      const timersSnap = await getDocs(collection(dbFirestore, "timers"));
      timersSnap.forEach(d => restoredDb.timers.push(d.data() as TimerState));

      // Restoring Submissions
      const submissionsSnap = await getDocs(collection(dbFirestore, "submissions"));
      submissionsSnap.forEach(d => restoredDb.submissions.push(d.data() as Submission));

      // Restoring Evaluations
      const evaluationsSnap = await getDocs(collection(dbFirestore, "evaluations"));
      evaluationsSnap.forEach(d => restoredDb.evaluations.push(d.data() as Evaluation));

      // Restoring Google Config
      const googleConfigDoc = await getDoc(doc(dbFirestore, "googleConfig", "main"));
      if (googleConfigDoc.exists()) {
        restoredDb.googleConfig = googleConfigDoc.data() as GoogleConfig;
      } else if (db.googleConfig) {
        restoredDb.googleConfig = db.googleConfig;
      }

      // Write to local cache
      fs.writeFileSync(DATABASE_FILE, JSON.stringify(restoredDb, null, 2), "utf-8");
      console.log("[FIREBASE] Local database data successfully updated from Firestore.");
    }
  } catch (err) {
    console.error("[FIREBASE] Initial sync from Firestore failed:", err);
  }
}

function writeDb(data: Database) {
  try {
    fs.writeFileSync(DATABASE_FILE, JSON.stringify(data, null, 2), "utf-8");
    if (dbFirestore) {
      syncToFirestore(data).catch((err) => console.error("Async Firestore sync failed:", err));
    }
  } catch (error) {
    console.error("Error writing to database file", error);
  }
}

async function clearAndWriteSheet(accessToken: string, spreadsheetId: string, sheetName: string, values: any[][]) {
  try {
    // Clear range
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}!A1:Z1000:clear`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      }
    });

    // Update range
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}!A1?valueInputOption=USER_ENTERED`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        range: `${sheetName}!A1`,
        majorDimension: "ROWS",
        values
      })
    });

    if (!res.ok) {
      const txt = await res.text();
      console.error(`Error updating sheet ${sheetName}:`, txt);
    }
  } catch (err) {
    console.error(`Error clearAndWriteSheet on ${sheetName}:`, err);
  }
}

async function readSheetValues(accessToken: string, spreadsheetId: string, sheetName: string): Promise<any[][]> {
  try {
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(sheetName)}!A1:Z1000`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.values || [];
  } catch (err) {
    console.error(`Error readSheetValues on ${sheetName}:`, err);
    return [];
  }
}

async function pushDataToGoogleSheets(accessToken: string, spreadsheetId: string, db: Database) {
  // 1. users
  const usersValues = [
    ["nip", "nama", "role", "password"],
    ...db.users.map(u => [u.nip, u.nama, u.role, u.password || ""])
  ];
  await clearAndWriteSheet(accessToken, spreadsheetId, "users", usersValues);

  // 2. themes
  const themesValues = [
    ["targetNip", "targetNama", "theme", "duration", "guideFileName", "guideFileData"],
    ...db.themes.map(t => [t.targetNip, t.targetNama, t.theme, String(t.duration), t.guideFileName || "", t.guideFileData || ""])
  ];
  await clearAndWriteSheet(accessToken, spreadsheetId, "themes", themesValues);

  // 3. timers
  const timersValues = [
    ["nip", "status", "startTime", "endTime"],
    ...db.timers.map(t => [t.nip, t.status, t.startTime || "", t.endTime || ""])
  ];
  await clearAndWriteSheet(accessToken, spreadsheetId, "timers", timersValues);

  // 4. submissions
  const subsValues = [
    ["nip", "nama", "type", "filename", "fileData", "uploadedAt", "driveFileId", "driveFileUrl"],
    ...db.submissions.map(s => [s.nip, s.nama, s.type, s.filename, s.fileData || "", s.uploadedAt, s.driveFileId || "", s.driveFileUrl || ""])
  ];
  await clearAndWriteSheet(accessToken, spreadsheetId, "submissions", subsValues);

  // 5. evaluations
  const evalsValues = [
    ["id", "candidateNip", "candidateNama", "evaluatorNip", "evaluatorNama", "stage", "scores", "notes", "updatedAt"],
    ...db.evaluations.map(e => [e.id, e.candidateNip, e.candidateNama, e.evaluatorNip, e.evaluatorNama, e.stage, JSON.stringify(e.scores), e.notes || "", e.updatedAt])
  ];
  await clearAndWriteSheet(accessToken, spreadsheetId, "evaluations", evalsValues);
}

async function pullDataFromGoogleSheets(accessToken: string, spreadsheetId: string): Promise<Partial<Database>> {
  const result: Partial<Database> = {};

  // 1. Read users
  const usersRows = await readSheetValues(accessToken, spreadsheetId, "users");
  if (usersRows.length > 1) {
    const headers = usersRows[0];
    result.users = usersRows.slice(1).map(row => {
      const u: any = {};
      headers.forEach((h, i) => {
        u[h] = row[i] || "";
      });
      return u as User;
    });
  }

  // 2. Read themes
  const themesRows = await readSheetValues(accessToken, spreadsheetId, "themes");
  if (themesRows.length > 1) {
    const headers = themesRows[0];
    result.themes = themesRows.slice(1).map(row => {
      const t: any = {};
      headers.forEach((h, i) => {
        if (h === "duration") {
          t[h] = parseInt(row[i] || "0");
        } else {
          t[h] = row[i] || "";
        }
      });
      return t as Theme;
    });
  }

  // 3. Read timers
  const timersRows = await readSheetValues(accessToken, spreadsheetId, "timers");
  if (timersRows.length > 1) {
    const headers = timersRows[0];
    result.timers = timersRows.slice(1).map(row => {
      const t: any = {};
      headers.forEach((h, i) => {
        t[h] = row[i] || "";
      });
      return t as TimerState;
    });
  }

  // 4. Read submissions
  const subsRows = await readSheetValues(accessToken, spreadsheetId, "submissions");
  if (subsRows.length > 1) {
    const headers = subsRows[0];
    result.submissions = subsRows.slice(1).map(row => {
      const s: any = {};
      headers.forEach((h, i) => {
        s[h] = row[i] || "";
      });
      return s as Submission;
    });
  }

  // 5. Read evaluations
  const evalsRows = await readSheetValues(accessToken, spreadsheetId, "evaluations");
  if (evalsRows.length > 1) {
    const headers = evalsRows[0];
    result.evaluations = evalsRows.slice(1).map(row => {
      const e: any = {};
      headers.forEach((h, i) => {
        if (h === "scores") {
          try {
            e[h] = JSON.parse(row[i] || "{}");
          } catch {
            e[h] = {};
          }
        } else {
          e[h] = row[i] || "";
        }
      });
      return e as Evaluation;
    });
  }

  return result;
}

async function createSpreadsheetAndFolder(accessToken: string, db: Database): Promise<{ spreadsheetId: string, spreadsheetUrl: string, folderId: string }> {
  // Create spreadsheet
  const sheetRes = await fetch("https://sheets.googleapis.com/v4/spreadsheets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      properties: {
        title: "SAPA PIMTI BASARNAS - Database Asesmen"
      },
      sheets: [
        { properties: { title: "users" } },
        { properties: { title: "themes" } },
        { properties: { title: "timers" } },
        { properties: { title: "submissions" } },
        { properties: { title: "evaluations" } }
      ]
    })
  });

  if (!sheetRes.ok) {
    const errText = await sheetRes.text();
    throw new Error(`Failed to create spreadsheet: ${errText}`);
  }

  const sheetData = await sheetRes.json();
  const spreadsheetId = sheetData.spreadsheetId;
  const spreadsheetUrl = sheetData.spreadsheetUrl;

  // Create folder in drive
  const folderRes = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name: "SAPA PIMTI BASARNAS - Berkas Unggahan",
      mimeType: "application/vnd.google-apps.folder"
    })
  });

  let folderId = "";
  if (folderRes.ok) {
    const folderData = await folderRes.json();
    folderId = folderData.id;
  } else {
    const errText = await folderRes.text();
    console.error("Failed to create folder:", errText);
  }

  // Populate data
  await pushDataToGoogleSheets(accessToken, spreadsheetId, db);

  return { spreadsheetId, spreadsheetUrl, folderId };
}

async function uploadFileToDrive(accessToken: string, filename: string, base64Data: string, folderId?: string) {
  try {
    const metadata = {
      name: filename,
      parents: folderId ? [folderId] : []
    };

    const boundary = "-------314159265358979323846";
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;

    let mimeType = "application/octet-stream";
    if (filename.endsWith(".pdf")) mimeType = "application/pdf";
    else if (filename.endsWith(".docx")) mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    else if (filename.endsWith(".pptx")) mimeType = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    else if (filename.endsWith(".ppt")) mimeType = "application/vnd.ms-powerpoint";
    else if (filename.endsWith(".doc")) mimeType = "application/msword";

    const multipartResponseBody = Buffer.concat([
      Buffer.from(delimiter + "Content-Type: application/json\r\n\r\n" + JSON.stringify(metadata)),
      Buffer.from(delimiter + "Content-Type: " + mimeType + "\r\nContent-Transfer-Encoding: base64\r\n\r\n" + base64Data),
      Buffer.from(closeDelimiter)
    ]);

    const res = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body: multipartResponseBody
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Failed to upload file to Google Drive:", errText);
      return null;
    }

    const result = await res.json();
    return {
      id: result.id,
      webContentLink: `https://drive.google.com/uc?export=download&id=${result.id}`
    };
  } catch (err) {
    console.error("Error uploadFileToDrive:", err);
    return null;
  }
}

  // API: Get current server time
  app.get("/api/server-time", (req, res) => {
    res.json({ serverTime: new Date().toISOString() });
  });

  // API: Login
  app.post("/api/auth/login", (req, res) => {
    const { nip, password } = req.body;
    if (!nip || !password) {
      return res.status(400).json({ message: "NIP dan Password harus diisi!" });
    }

    const db = readDb();
    const user = db.users.find((u) => u.nip === nip && u.password === password);

    if (!user) {
      return res.status(401).json({ message: "NIP atau Password salah!" });
    }

    // Return user without password
    const { password: _, ...userWithoutPassword } = user;
    res.json({
      token: `token_${user.nip}_${Date.now()}`,
      user: userWithoutPassword,
    });
  });

  // API: Get Users
  app.get("/api/users", (req, res) => {
    const db = readDb();
    // Return users without password for security, or keep them for editing if needed
    res.json(db.users);
  });

  // API: Add User
  app.post("/api/users", (req, res) => {
    const { nip, nama, password, role } = req.body;
    if (!nip || !nama || !password || !role) {
      return res.status(400).json({ message: "Semua field harus diisi!" });
    }

    const db = readDb();
    const existing = db.users.find((u) => u.nip === nip);
    if (existing) {
      return res.status(400).json({ message: "User dengan NIP tersebut sudah terdaftar!" });
    }

    const newUser: User = { nip, nama, password, role };
    db.users.push(newUser);
    writeDb(db);

    res.status(201).json({ message: "User berhasil ditambahkan", user: { nip, nama, role } });
  });

  // API: Edit User
  app.put("/api/users/:nip", (req, res) => {
    const { nip } = req.params;
    const { nama, password, role } = req.body;

    const db = readDb();
    const index = db.users.findIndex((u) => u.nip === nip);
    if (index === -1) {
      return res.status(404).json({ message: "User tidak ditemukan!" });
    }

    db.users[index].nama = nama || db.users[index].nama;
    db.users[index].role = role || db.users[index].role;
    if (password) {
      db.users[index].password = password;
    }

    writeDb(db);
    res.json({ message: "User berhasil diupdate", user: { nip, nama: db.users[index].nama, role: db.users[index].role } });
  });

  // API: Delete User
  app.delete("/api/users/:nip", (req, res) => {
    const { nip } = req.params;
    const db = readDb();

    const initialCount = db.users.length;
    db.users = db.users.filter((u) => u.nip !== nip);

    if (db.users.length === initialCount) {
      return res.status(404).json({ message: "User tidak ditemukan!" });
    }

    // Also remove related data for consistency
    db.themes = db.themes.filter((t) => t.targetNip !== nip);
    db.timers = db.timers.filter((t) => t.nip !== nip);
    db.submissions = db.submissions.filter((s) => s.nip !== nip);
    db.evaluations = db.evaluations.filter((e) => e.candidateNip !== nip);

    writeDb(db);
    res.json({ message: "User berhasil dihapus" });
  });

  // API: Themes Management
  app.get("/api/policy-brief/themes", (req, res) => {
    const db = readDb();
    res.json(db.themes);
  });

  // API: Create Theme / Policy Brief setup
  app.post("/api/policy-brief/themes", (req, res) => {
    const { targetNip, theme, duration, guideFileName, guideFileData } = req.body;

    if (!targetNip || !theme || !duration) {
      return res.status(400).json({ message: "NIP Sasaran, Tema, dan Durasi harus diisi!" });
    }

    const db = readDb();
    const user = db.users.find((u) => u.nip === targetNip && u.role === "peserta");
    if (!user) {
      return res.status(404).json({ message: "Peserta tidak ditemukan di sistem!" });
    }

    // Filter out existing active theme for this participant (Only one active theme allowed)
    db.themes = db.themes.filter((t) => t.targetNip !== targetNip);

    const newTheme: Theme = {
      targetNip,
      targetNama: user.nama,
      theme,
      duration: parseInt(duration),
      guideFileName,
      guideFileData,
    };

    db.themes.push(newTheme);
    writeDb(db);

    res.status(201).json({ message: "Tema policy brief berhasil diatur untuk " + user.nama });
  });

  // API: Get Peserta Theme and Timer status
  app.get("/api/peserta/policy-brief/:nip", (req, res) => {
    const { nip } = req.params;
    const db = readDb();

    const theme = db.themes.find((t) => t.targetNip === nip);
    let timer = db.timers.find((t) => t.nip === nip);

    if (!timer) {
      timer = { nip, status: "belum_mulai" };
    } else {
      // Evaluate if time is up using server time
      if (timer.status === "menulis" && timer.endTime) {
        const now = new Date();
        const end = new Date(timer.endTime);
        if (now >= end) {
          timer.status = "selesai";
          // write back status update
          const idx = db.timers.findIndex((t) => t.nip === nip);
          if (idx !== -1) {
            db.timers[idx].status = "selesai";
          } else {
            db.timers.push(timer);
          }
          writeDb(db);
        }
      }
    }

    res.json({
      theme: theme || null,
      timer,
    });
  });

  // API: Start writing Policy Brief (Triggered by Peserta)
  app.post("/api/peserta/policy-brief/start", (req, res) => {
    const { nip } = req.body;
    if (!nip) {
      return res.status(400).json({ message: "NIP harus disertakan!" });
    }

    const db = readDb();
    const theme = db.themes.find((t) => t.targetNip === nip);
    if (!theme) {
      return res.status(400).json({ message: "Tema Policy Brief belum ditentukan oleh Admin!" });
    }

    let timerIdx = db.timers.findIndex((t) => t.nip === nip);
    const now = new Date();
    const durationMs = theme.duration * 60 * 1000;
    const end = new Date(now.getTime() + durationMs);

    const newTimer: TimerState = {
      nip,
      status: "menulis",
      startTime: now.toISOString(),
      endTime: end.toISOString(),
    };

    if (timerIdx !== -1) {
      // If they already started, keep original or reset if allowed. Let's enforce start
      if (db.timers[timerIdx].status !== "belum_mulai") {
        return res.status(400).json({
          message: "Anda sudah memulai sesi penulisan ini sebelumnya!",
          timer: db.timers[timerIdx],
        });
      }
      db.timers[timerIdx] = newTimer;
    } else {
      db.timers.push(newTimer);
    }

    writeDb(db);
    res.json({ message: "Sesi penulisan dimulai. Selamat bekerja!", timer: newTimer });
  });

  // API: Upload Files (Policy Brief or Paparan)
  app.post("/api/peserta/upload", (req, res) => {
    const { nip, type, filename, fileData } = req.body;

    if (!nip || !type || !filename || !fileData) {
      return res.status(400).json({ message: "Parameter unggahan tidak lengkap!" });
    }

    const db = readDb();
    const user = db.users.find((u) => u.nip === nip);
    if (!user) {
      return res.status(404).json({ message: "User tidak ditemukan!" });
    }

    // If uploading policy brief, validate timer
    if (type === "policy_brief") {
      const timer = db.timers.find((t) => t.nip === nip);
      if (!timer || timer.status === "belum_mulai") {
        return res.status(400).json({ message: "Anda belum menekan tombol 'Mulai Menulis'!" });
      }

      const now = new Date();
      if (timer.endTime) {
        const end = new Date(timer.endTime);
        if (now > end) {
          // Lock upload
          timer.status = "selesai";
          writeDb(db);
          return res.status(403).json({ message: "Batas waktu pengerjaan telah habis! Unggahan ditolak." });
        }
      }
    }

    // Filter out previous uploads of the same type for this candidate to overwrite/replace
    db.submissions = db.submissions.filter((s) => !(s.nip === nip && s.type === type));

    const newSubmission: Submission = {
      nip,
      nama: user.nama,
      type,
      filename,
      fileData,
      uploadedAt: new Date().toISOString(),
    };

    // Google Drive backup upload if token is available
    const googleToken = (req.headers["x-google-token"] || req.headers["authorization"]?.toString().replace("Bearer ", "")) as string | undefined;
    if (googleToken && db.googleConfig?.isConnected && db.googleConfig?.folderId) {
      uploadFileToDrive(googleToken, filename, fileData, db.googleConfig.folderId)
        .then((driveRes) => {
          if (driveRes) {
            newSubmission.driveFileId = driveRes.id;
            newSubmission.driveFileUrl = driveRes.webContentLink;
            // Write database with updated drive fields
            const dbRefreshed = readDb();
            const subIndex = dbRefreshed.submissions.findIndex((s) => s.nip === nip && s.type === type);
            if (subIndex !== -1) {
              dbRefreshed.submissions[subIndex].driveFileId = driveRes.id;
              dbRefreshed.submissions[subIndex].driveFileUrl = driveRes.webContentLink;
              writeDb(dbRefreshed);
              // Sync to spreadsheet
              if (dbRefreshed.googleConfig?.spreadsheetId) {
                pushDataToGoogleSheets(googleToken, dbRefreshed.googleConfig.spreadsheetId, dbRefreshed).catch(e => {
                  console.error("Failed to sync upload to Google Sheets:", e);
                });
              }
            }
          }
        })
        .catch((err) => {
          console.error("Google Drive backup failed:", err);
        });
    }

    db.submissions.push(newSubmission);

    // If policy brief uploaded, we can mark timer status as finished or keep it as 'menulis' with sisa waktu
    // The user states: "Peserta dapat mengganti file sebelum waktu habis, namun setelah waktu habis tidak bisa mengunggah lagi."
    // So we keep timer status 'menulis' and only let them overwrite as long as time hasn't expired.

    writeDb(db);
    res.status(201).json({ message: "Berkas berhasil diunggah!" });
  });

  // API: Get Monitoring Status (Admin Panel)
  app.get("/api/monitoring/status", (req, res) => {
    const db = readDb();
    const participants = db.users.filter((u) => u.role === "peserta");

    const statusList = participants.map((p) => {
      const timer = db.timers.find((t) => t.nip === p.nip) || ({ nip: p.nip, status: "belum_mulai" } as TimerState);
      const theme = db.themes.find((t) => t.targetNip === p.nip);
      const submissionPb = db.submissions.find((s) => s.nip === p.nip && s.type === "policy_brief");
      const submissionPr = db.submissions.find((s) => s.nip === p.nip && s.type === "paparan");

      // Calculate time left in seconds
      let timeLeftSeconds = 0;
      let status = timer.status;

      if (timer.status === "menulis" && timer.endTime) {
        const now = new Date();
        const end = new Date(timer.endTime);
        if (now >= end) {
          status = "selesai";
          timeLeftSeconds = 0;
        } else {
          timeLeftSeconds = Math.max(0, Math.floor((end.getTime() - now.getTime()) / 1000));
        }
      }

      return {
        nip: p.nip,
        nama: p.nama,
        theme: theme ? theme.theme : "Belum Ditentukan",
        duration: theme ? theme.duration : 0,
        status: status,
        startTime: timer.startTime || null,
        endTime: timer.endTime || null,
        timeLeftSeconds,
        hasUploadedPb: !!submissionPb,
        pbFileName: submissionPb ? submissionPb.filename : null,
        pbUploadedAt: submissionPb ? submissionPb.uploadedAt : null,
        hasUploadedPaparan: !!submissionPr,
        paparanFileName: submissionPr ? submissionPr.filename : null,
        paparanUploadedAt: submissionPr ? submissionPr.uploadedAt : null,
      };
    });

    res.json(statusList);
  });

  // API: Reset Participant Status (Admin Panel)
  app.post("/api/monitoring/reset/:nip", (req, res) => {
    const { nip } = req.params;
    const db = readDb();

    const idx = db.timers.findIndex((t) => t.nip === nip);
    if (idx !== -1) {
      db.timers[idx].status = "belum_mulai";
      delete db.timers[idx].startTime;
      delete db.timers[idx].endTime;
    } else {
      db.timers.push({ nip, status: "belum_mulai" });
    }

    writeDb(db);
    res.json({ message: "Status penulisan peserta berhasil direset menjadi belum mulai." });
  });

  // API: Get All Uploads for Admin / Pimpinan Tabulated View
  app.get("/api/monitoring/uploads", (req, res) => {
    const db = readDb();
    res.json(db.submissions);
  });

  // API: Delete Participant Upload (Admin Only)
  app.delete("/api/monitoring/uploads/:nip/:type", (req, res) => {
    const { nip, type } = req.params;
    const db = readDb();

    const initialLength = db.submissions.length;
    db.submissions = db.submissions.filter((s) => !(s.nip === nip && s.type === type));

    if (db.submissions.length === initialLength) {
      return res.status(404).json({ message: "Berkas tidak ditemukan!" });
    }

    writeDb(db);
    res.json({ message: "Berkas unggahan berhasil dihapus." });
  });

  // API: Download Participant Upload
  app.get("/api/download/:nip/:type", (req, res) => {
    const { nip, type } = req.params;
    const db = readDb();

    const sub = db.submissions.find((s) => s.nip === nip && s.type === type);
    if (!sub || !sub.fileData) {
      return res.status(404).send("File tidak ditemukan!");
    }

    const fileBuffer = Buffer.from(sub.fileData, "base64");
    res.setHeader("Content-Disposition", `attachment; filename="${sub.filename}"`);
    res.setHeader("Content-Type", "application/octet-stream");
    res.send(fileBuffer);
  });

  // API: Download Guide Template (Policy Brief Format)
  app.get("/api/download-guide/:targetNip", (req, res) => {
    const { targetNip } = req.params;
    const db = readDb();

    const theme = db.themes.find((t) => t.targetNip === targetNip);
    if (!theme || !theme.guideFileData) {
      return res.status(404).send("Berkas panduan/format acuan tidak tersedia!");
    }

    const fileBuffer = Buffer.from(theme.guideFileData, "base64");
    res.setHeader("Content-Disposition", `attachment; filename="${theme.guideFileName || "Format_Policy_Brief.docx"}"`);
    res.setHeader("Content-Type", "application/octet-stream");
    res.send(fileBuffer);
  });

  // API: Get Pimpinan Evaluation & Candidate scoring
  app.get("/api/pimpinan/evaluations", (req, res) => {
    const db = readDb();
    res.json({
      evaluations: db.evaluations,
      candidates: db.users.filter((u) => u.role === "peserta"),
    });
  });

  // API: Save/Update scoring
  app.post("/api/pimpinan/evaluations", (req, res) => {
    const { candidateNip, evaluatorNip, stage, scores, notes } = req.body;

    if (!candidateNip || !evaluatorNip || !stage || !scores) {
      return res.status(400).json({ message: "Data penilaian tidak lengkap!" });
    }

    const db = readDb();
    const candidate = db.users.find((u) => u.nip === candidateNip);
    const evaluator = db.users.find((u) => u.nip === evaluatorNip);

    if (!candidate || !evaluator) {
      return res.status(404).json({ message: "Peserta atau Pimpinan tidak ditemukan!" });
    }

    const evalId = `${candidateNip}-${evaluatorNip}-${stage}`;

    // Calculate total score
    const values = Object.values(scores) as number[];
    const totalScore = values.reduce((sum, v) => sum + v, 0) / (values.length || 1);

    const existingIndex = db.evaluations.findIndex((e) => e.id === evalId);

    const newEval: Evaluation = {
      id: evalId,
      candidateNip,
      candidateNama: candidate.nama,
      evaluatorNip,
      evaluatorNama: evaluator.nama,
      stage,
      scores,
      notes: notes || "",
      updatedAt: new Date().toISOString(),
    };

    if (existingIndex !== -1) {
      db.evaluations[existingIndex] = newEval;
    } else {
      db.evaluations.push(newEval);
    }

    writeDb(db);
    res.json({ message: "Penilaian berhasil disimpan!", evaluation: newEval });
  });

  // API: Get Google Workspace configuration and connection status
  app.get("/api/google/config", (req, res) => {
    const db = readDb();
    res.json(db.googleConfig || { isConnected: false });
  });

  // API: Connect Google Workspace (Create Spreadsheet & Folder)
  app.post("/api/google/connect", async (req, res) => {
    const { accessToken } = req.body;
    if (!accessToken) {
      return res.status(400).json({ message: "Access token Google diperlukan!" });
    }

    try {
      const db = readDb();
      const googleInfo = await createSpreadsheetAndFolder(accessToken, db);
      
      db.googleConfig = {
        spreadsheetId: googleInfo.spreadsheetId,
        spreadsheetUrl: googleInfo.spreadsheetUrl,
        folderId: googleInfo.folderId,
        isConnected: true
      };

      writeDb(db);
      res.json({
        message: "Koneksi Google Sheets & Drive berhasil diinisialisasi!",
        config: db.googleConfig
      });
    } catch (err: any) {
      console.error("Failed to connect Google Workspace:", err);
      res.status(500).json({ message: "Gagal menghubungkan Google Workspace: " + err.message });
    }
  });

  // API: Disconnect Google Workspace
  app.post("/api/google/disconnect", (req, res) => {
    const db = readDb();
    db.googleConfig = {
      isConnected: false
    };
    writeDb(db);
    res.json({ message: "Koneksi Google Workspace dinonaktifkan." });
  });

  // API: Manual Sync Local Database to Google Sheets
  app.post("/api/google/sync-to-sheets", async (req, res) => {
    const { accessToken } = req.body;
    if (!accessToken) {
      return res.status(400).json({ message: "Access token Google diperlukan!" });
    }

    const db = readDb();
    if (!db.googleConfig?.isConnected || !db.googleConfig?.spreadsheetId) {
      return res.status(400).json({ message: "Google Workspace belum dikoneksikan!" });
    }

    try {
      await pushDataToGoogleSheets(accessToken, db.googleConfig.spreadsheetId, db);
      res.json({ message: "Database berhasil diekspor dan disinkronkan ke Google Sheets!" });
    } catch (err: any) {
      console.error("Sync to sheets error:", err);
      res.status(500).json({ message: "Gagal melakukan ekspor: " + err.message });
    }
  });

  // API: Manual Sync Google Sheets to Local Database
  app.post("/api/google/sync-from-sheets", async (req, res) => {
    const { accessToken } = req.body;
    if (!accessToken) {
      return res.status(400).json({ message: "Access token Google diperlukan!" });
    }

    const db = readDb();
    if (!db.googleConfig?.isConnected || !db.googleConfig?.spreadsheetId) {
      return res.status(400).json({ message: "Google Workspace belum dikoneksikan!" });
    }

    try {
      const sheetData = await pullDataFromGoogleSheets(accessToken, db.googleConfig.spreadsheetId);
      
      // Merge spreadsheet data back into local database
      if (sheetData.users) db.users = sheetData.users;
      if (sheetData.themes) db.themes = sheetData.themes;
      if (sheetData.timers) db.timers = sheetData.timers;
      if (sheetData.submissions) db.submissions = sheetData.submissions;
      if (sheetData.evaluations) db.evaluations = sheetData.evaluations;

      writeDb(db);
      res.json({ message: "Database lokal berhasil diperbarui dari Google Sheets!" });
    } catch (err: any) {
      console.error("Sync from sheets error:", err);
      res.status(500).json({ message: "Gagal mengimpor dari Google Sheets: " + err.message });
    }
  });

  // API: Get Firebase Configuration & Status
  app.get("/api/firebase/status", (req, res) => {
    if (firebaseConfig) {
      res.json({
        initialized: !!dbFirestore,
        projectId: firebaseConfig.projectId,
        appId: firebaseConfig.appId,
        firestoreDatabaseId: firebaseConfig.firestoreDatabaseId || "default",
        authDomain: firebaseConfig.authDomain,
        storageBucket: firebaseConfig.storageBucket,
        apiKey: firebaseConfig.apiKey ? `${firebaseConfig.apiKey.substring(0, 6)}...` : "N/A",
        status: dbFirestore ? "ACTIVE" : "ERROR",
        configSource: process.env.FIREBASE_CONFIG ? "FIREBASE_CONFIG_ENV" : (process.env.FIREBASE_PROJECT_ID ? "INDIVIDUAL_ENV" : "FILE_JSON")
      });
    } else {
      res.json({ initialized: false, status: "NOT_CONFIGURED" });
    }
  });

  // Serve static files in production or hook Vite in development
  async function initializeAppServer() {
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

    if (process.env.VERCEL !== "1") {
      app.listen(PORT, "0.0.0.0", () => {
        console.log(`[SERVER] Running at http://0.0.0.0:${PORT}`);
        initializeFirebaseSync().catch((err) => {
          console.error("[FIREBASE] Async initializeFirebaseSync failed:", err);
        });
      });
    } else {
      console.log("[SERVER] Running in Vercel Serverless environment. Skip app.listen().");
      initializeFirebaseSync().catch((err) => {
        console.error("[FIREBASE] Async initializeFirebaseSync failed in Vercel environment:", err);
      });
    }
  }

  initializeAppServer().catch((err) => {
    console.error("Failed to initialize server application:", err);
  });

  export default app;
