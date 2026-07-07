import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

const PORT = 3000;
const DATABASE_FILE = path.join(process.cwd(), "data.json");

// Structure of our JSON database
interface User {
  nip: string;
  nama: string;
  role: "admin" | "peserta" | "pimpinan";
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

interface Database {
  users: User[];
  themes: Theme[];
  timers: TimerState[];
  submissions: Submission[];
  evaluations: Evaluation[];
}

// Initial seeding of database
const initialData: Database = {
  users: [
    { nip: "12345", nama: "Admin Kepegawaian Basarnas", role: "admin", password: "password123" },
    { nip: "19910101", nama: "Budi Santoso, S.ST.", role: "peserta", password: "peserta123" },
    { nip: "19920202", nama: "Andi Wijaya, M.Tr.AP.", role: "peserta", password: "peserta123" },
    { nip: "19930303", nama: "Siti Rahmawati, S.Sos.", role: "peserta", password: "peserta123" },
    { nip: "pimpinan1", nama: "Drs. Heri Suryono (Penilai Utama)", role: "pimpinan", password: "pimpinan123" },
    { nip: "pimpinan2", nama: "Marsma TNI Wahyu A. (Penilai Ahli)", role: "pimpinan", password: "pimpinan123" },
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
};

// Database utility helper functions
function readDb(): Database {
  try {
    if (!fs.existsSync(DATABASE_FILE)) {
      fs.writeFileSync(DATABASE_FILE, JSON.stringify(initialData, null, 2), "utf-8");
      return initialData;
    }
    const data = fs.readFileSync(DATABASE_FILE, "utf-8");
    return JSON.parse(data);
  } catch (error) {
    console.error("Error reading database file, resetting to initial state", error);
    return initialData;
  }
}

function writeDb(data: Database) {
  try {
    fs.writeFileSync(DATABASE_FILE, JSON.stringify(data, null, 2), "utf-8");
  } catch (error) {
    console.error("Error writing to database file", error);
  }
}

async function startServer() {
  const app = express();

  // Configure body size limits to support base64 file uploads (PDF, Word, PPTX)
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  // Helper middleware for basic log
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
  });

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

  // Serve static files in production or hook Vite in development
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
    console.log(`[SERVER] Running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server", err);
});
