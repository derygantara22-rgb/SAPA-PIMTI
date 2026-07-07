import React, { useState, useEffect, useRef } from "react";
import {
  User as UserIcon,
  BookOpen,
  FileText,
  Clock,
  LogOut,
  Upload,
  Download,
  Trash2,
  CheckCircle,
  AlertCircle,
  Search,
  Users,
  Shield,
  FileSignature,
  FileCheck,
  Award,
  RefreshCw,
  Info,
  ChevronRight,
  Eye,
  Lock,
  ChevronDown,
  Timer
} from "lucide-react";
import {
  User,
  Theme,
  TimerState,
  Submission,
  Evaluation,
  MonitoringStatus,
  PB_SCORE_ASPECTS,
  PRESENTATION_SCORE_ASPECTS,
  INTERVIEW_SCORE_ASPECTS
} from "./types";

export default function App() {
  // Authentication & session state
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loginNip, setLoginNip] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [isLoadingAuth, setIsLoadingAuth] = useState(false);

  // General App views
  const [activeMenu, setActiveMenu] = useState<string>("");

  // Toast notifications state
  const [toasts, setToasts] = useState<Array<{ id: string; message: string; type: "success" | "error" | "info" }>>([]);

  // Confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Data storage states (fetched from API)
  const [users, setUsers] = useState<User[]>([]);
  const [themes, setThemes] = useState<Theme[]>([]);
  const [monitoringList, setMonitoringList] = useState<MonitoringStatus[]>([]);
  const [allSubmissions, setAllSubmissions] = useState<Submission[]>([]);
  const [pimpinanData, setPimpinanData] = useState<{ evaluations: Evaluation[]; candidates: User[] }>({
    evaluations: [],
    candidates: []
  });

  // UI Interactive States
  // 1. User management forms
  const [userFormNip, setUserFormNip] = useState("");
  const [userFormNama, setUserFormNama] = useState("");
  const [userFormPassword, setUserFormPassword] = useState("");
  const [userFormRole, setUserFormRole] = useState<"admin" | "peserta" | "pimpinan">("peserta");
  const [editingNip, setEditingNip] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(1);
  const usersPerPage = 5;

  // 2. Theme management forms
  const [themeFormNip, setThemeFormNip] = useState("");
  const [themeFormTitle, setThemeFormTitle] = useState("");
  const [themeFormDuration, setThemeFormDuration] = useState("90");
  const [themeFormFile, setThemeFormFile] = useState<{ name: string; base64: string } | null>(null);
  const themeFileRef = useRef<HTMLInputElement>(null);

  // 3. Submissions monitoring filters
  const [uploadSearch, setUploadSearch] = useState("");
  const [activeUploadTab, setActiveUploadTab] = useState<"policy_brief" | "paparan">("policy_brief");

  // 4. Participant view states
  const [pesertaTheme, setPesertaTheme] = useState<Theme | null>(null);
  const [pesertaTimer, setPesertaTimer] = useState<TimerState | null>(null);
  const [pesertaFilePb, setPesertaFilePb] = useState<File | null>(null);
  const [pesertaFilePr, setPesertaFilePr] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number>(0); // in seconds
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // 5. Evaluator (Pimpinan) view states
  const [evalActiveStage, setEvalActiveStage] = useState<"policy_brief" | "paparan" | "wawancara">("policy_brief");
  const [selectedCandidate, setSelectedCandidate] = useState<User | null>(null);
  const [evalScores, setEvalScores] = useState<Record<string, number>>({});
  const [evalNotes, setEvalNotes] = useState("");
  const [pimpinanSearch, setPimpinanSearch] = useState("");

  // Restore session from localStorage on mount
  useEffect(() => {
    const savedUser = localStorage.getItem("basarnas_user");
    const savedToken = localStorage.getItem("basarnas_token");
    if (savedUser && savedToken) {
      const u = JSON.parse(savedUser) as User;
      setCurrentUser(u);
      setAuthToken(savedToken);
      // Auto routing based on role
      routeDefaultMenu(u.role);
    }
  }, []);

  // Fetch role-specific data whenever user/menu changes
  useEffect(() => {
    if (currentUser) {
      if (currentUser.role === "admin") {
        fetchAdminData();
      } else if (currentUser.role === "peserta") {
        fetchPesertaData();
      } else if (currentUser.role === "pimpinan") {
        fetchPimpinanData();
      }
    }
  }, [currentUser, activeMenu]);

  // Handle participant countdown clock
  useEffect(() => {
    if (pesertaTimer && pesertaTimer.status === "menulis" && pesertaTimer.endTime) {
      const calculateTimeLeft = () => {
        const end = new Date(pesertaTimer.endTime!).getTime();
        const now = Date.now();
        const diff = Math.max(0, Math.floor((end - now) / 1000));
        setTimeLeft(diff);

        if (diff <= 0) {
          // Time expired
          setPesertaTimer(prev => prev ? { ...prev, status: "selesai" } : null);
          showToast("Waktu pengerjaan policy brief Anda telah habis!", "error");
          if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
        }
      };

      calculateTimeLeft();
      timerIntervalRef.current = setInterval(calculateTimeLeft, 1000);
    } else {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      setTimeLeft(0);
    }

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [pesertaTimer]);

  // Fetch admin-related data
  const fetchAdminData = async () => {
    try {
      const [uRes, tRes, mRes, sRes] = await Promise.all([
        fetch("/api/users"),
        fetch("/api/policy-brief/themes"),
        fetch("/api/monitoring/status"),
        fetch("/api/monitoring/uploads")
      ]);

      if (uRes.ok) setUsers(await uRes.json());
      if (tRes.ok) setThemes(await tRes.json());
      if (mRes.ok) setMonitoringList(await mRes.json());
      if (sRes.ok) setAllSubmissions(await sRes.json());
    } catch (e) {
      showToast("Gagal memuat data dari server.", "error");
    }
  };

  // Fetch participant-specific data
  const fetchPesertaData = async () => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/peserta/policy-brief/${currentUser.nip}`);
      if (res.ok) {
        const data = await res.json();
        setPesertaTheme(data.theme);
        setPesertaTimer(data.timer);
      }
      // Also get their current uploads from monitoring status list or a direct check
      const mRes = await fetch("/api/monitoring/status");
      if (mRes.ok) {
        const list = (await mRes.json()) as MonitoringStatus[];
        const myStatus = list.find(x => x.nip === currentUser.nip);
        if (myStatus) {
          // If already has uploads, we reflect that
        }
      }
    } catch (e) {
      showToast("Gagal menyinkronkan waktu dan tema dari server.", "error");
    }
  };

  // Fetch evaluator (Pimpinan) specific data
  const fetchPimpinanData = async () => {
    try {
      const [evalRes, subRes] = await Promise.all([
        fetch("/api/pimpinan/evaluations"),
        fetch("/api/monitoring/uploads")
      ]);

      if (evalRes.ok) setPimpinanData(await evalRes.json());
      if (subRes.ok) setAllSubmissions(await subRes.json());
    } catch (e) {
      showToast("Gagal memuat data penilaian dan unggahan peserta.", "error");
    }
  };

  // Set default active tab based on role
  const routeDefaultMenu = (role: "admin" | "peserta" | "pimpinan") => {
    if (role === "admin") {
      setActiveMenu("manajemen_user");
    } else if (role === "peserta") {
      setActiveMenu("policy_brief");
    } else if (role === "pimpinan") {
      setActiveMenu("monitoring_unggahan");
    }
  };

  // Handle Toast helper
  const showToast = (message: string, type: "success" | "error" | "info" = "success") => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Custom Confirmation Dialog Helper
  const askConfirmation = (title: string, message: string, onConfirm: () => void) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm: () => {
        onConfirm();
        setConfirmModal(null);
      }
    });
  };

  // Log in user
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginNip || !loginPassword) {
      setAuthError("NIP dan Password harus diisi!");
      return;
    }

    setIsLoadingAuth(true);
    setAuthError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nip: loginNip, password: loginPassword })
      });

      const data = await response.json();
      if (response.ok) {
        setCurrentUser(data.user);
        setAuthToken(data.token);
        localStorage.setItem("basarnas_user", JSON.stringify(data.user));
        localStorage.setItem("basarnas_token", data.token);
        showToast(`Selamat datang kembali, ${data.user.nama}!`, "success");
        routeDefaultMenu(data.user.role);
        setLoginNip("");
        setLoginPassword("");
      } else {
        setAuthError(data.message || "Login gagal. Periksa kembali NIP & Password Anda.");
      }
    } catch (err) {
      setAuthError("Koneksi ke server gagal. Pastikan backend aktif.");
    } finally {
      setIsLoadingAuth(false);
    }
  };

  // Quick Demo Login helpers
  const handleDemoLogin = (nip: string, pass: string) => {
    setLoginNip(nip);
    setLoginPassword(pass);
    setAuthError("");
  };

  // Log out user
  const handleLogout = () => {
    askConfirmation("Konfirmasi Keluar", "Apakah Anda yakin ingin keluar dari sistem?", () => {
      setCurrentUser(null);
      setAuthToken(null);
      localStorage.removeItem("basarnas_user");
      localStorage.removeItem("basarnas_token");
      setPesertaTheme(null);
      setPesertaTimer(null);
      showToast("Berhasil keluar dari akun.", "info");
    });
  };

  // Convert File object to Base64 String
  const getBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const resultStr = reader.result as string;
        const base64Index = resultStr.indexOf(";base64,");
        if (base64Index !== -1) {
          resolve(resultStr.substring(base64Index + 8));
        } else {
          resolve(resultStr);
        }
      };
      reader.onerror = error => reject(error);
    });
  };

  // User Management Actions (Admin)
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userFormNip || !userFormNama || (!editingNip && !userFormPassword) || !userFormRole) {
      showToast("Mohon isi seluruh bidang formulir wajib!", "error");
      return;
    }

    const payload = {
      nama: userFormNama,
      password: userFormPassword || undefined,
      role: userFormRole
    };

    try {
      if (editingNip) {
        const res = await fetch(`/api/users/${editingNip}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message, "success");
          clearUserForm();
          fetchAdminData();
        } else {
          showToast(data.message, "error");
        }
      } else {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nip: userFormNip, ...payload })
        });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message, "success");
          clearUserForm();
          fetchAdminData();
        } else {
          showToast(data.message, "error");
        }
      }
    } catch (err) {
      showToast("Terjadi gangguan saat menyimpan data.", "error");
    }
  };

  const handleEditUser = (user: User) => {
    setEditingNip(user.nip);
    setUserFormNip(user.nip);
    setUserFormNama(user.nama);
    setUserFormRole(user.role);
    setUserFormPassword(""); // Leave empty unless modifying
  };

  const handleDeleteUser = (nip: string, nama: string) => {
    askConfirmation("Hapus Pengguna", `Apakah Anda yakin ingin menghapus akun ${nama} (NIP: ${nip})? Tindakan ini juga akan menghapus seluruh rekaman pengerjaan, berkas, dan nilai peserta tersebut.`, async () => {
      try {
        const res = await fetch(`/api/users/${nip}`, { method: "DELETE" });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message, "success");
          if (editingNip === nip) clearUserForm();
          fetchAdminData();
        } else {
          showToast(data.message, "error");
        }
      } catch (err) {
        showToast("Gagal menghapus pengguna.", "error");
      }
    });
  };

  const clearUserForm = () => {
    setEditingNip(null);
    setUserFormNip("");
    setUserFormNama("");
    setUserFormPassword("");
    setUserFormRole("peserta");
  };

  // Theme Management Actions (Admin)
  const handleGuideFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const validExtensions = [".doc", ".docx"];
      const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
      if (!validExtensions.includes(ext)) {
        showToast("Format acuan wajib berupa berkas Word (.doc, .docx)!", "error");
        if (themeFileRef.current) themeFileRef.current.value = "";
        return;
      }

      try {
        const base64 = await getBase64(file);
        setThemeFormFile({ name: file.name, base64 });
        showToast("Berkas acuan berhasil divalidasi.", "info");
      } catch (error) {
        showToast("Gagal membaca isi berkas.", "error");
      }
    }
  };

  const handleSaveTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!themeFormNip || !themeFormTitle || !themeFormDuration) {
      showToast("Mohon lengkapi NIP Peserta, Judul Tema, dan Durasi!", "error");
      return;
    }

    const payload = {
      targetNip: themeFormNip,
      theme: themeFormTitle,
      duration: parseInt(themeFormDuration),
      guideFileName: themeFormFile?.name,
      guideFileData: themeFormFile?.base64
    };

    try {
      const res = await fetch("/api/policy-brief/themes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message, "success");
        setThemeFormNip("");
        setThemeFormTitle("");
        setThemeFormDuration("90");
        setThemeFormFile(null);
        if (themeFileRef.current) themeFileRef.current.value = "";
        fetchAdminData();
      } else {
        showToast(data.message, "error");
      }
    } catch (err) {
      showToast("Gagal menyimpan tema kebijakan.", "error");
    }
  };

  // Reset writing timer (Admin Monitoring)
  const handleResetTimer = (nip: string, nama: string) => {
    askConfirmation("Reset Status Pengerjaan", `Apakah Anda yakin ingin melakukan reset pengerjaan untuk ${nama}? Status pengerjaan akan kembali ke 'Belum Mulai' dan seluruh timer di server akan dihapus.`, async () => {
      try {
        const res = await fetch(`/api/monitoring/reset/${nip}`, { method: "POST" });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message, "success");
          fetchAdminData();
        } else {
          showToast(data.message, "error");
        }
      } catch (e) {
        showToast("Gagal mereset status peserta.", "error");
      }
    });
  };

  // Delete Uploaded File (Admin Only)
  const handleDeleteUpload = (nip: string, type: "policy_brief" | "paparan", filename: string) => {
    const typeLabel = type === "policy_brief" ? "Policy Brief" : "Paparan Presentasi";
    askConfirmation("Hapus Berkas Unggahan", `Apakah Anda yakin ingin menghapus berkas '${filename}' (${typeLabel})? Berkas yang terhapus tidak dapat dipulihkan kembali.`, async () => {
      try {
        const res = await fetch(`/api/monitoring/uploads/${nip}/${type}`, { method: "DELETE" });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message, "success");
          fetchAdminData();
        } else {
          showToast(data.message, "error");
        }
      } catch (err) {
        showToast("Gagal menghapus berkas.", "error");
      }
    });
  };

  // Participant Sesi Writing Trigger
  const handleStartWriting = () => {
    if (!pesertaTheme) return;
    askConfirmation("Mulai Sesi Penulisan", `Sesi pengerjaan Policy Brief akan segera dimulai. Waktu pengerjaan adalah ${pesertaTheme.duration} menit dan hitung mundur akan berjalan otomatis di server secara nonstop. Pastikan Anda siap. Mulai sekarang?`, async () => {
      if (!currentUser) return;
      try {
        const res = await fetch("/api/peserta/policy-brief/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nip: currentUser.nip })
        });
        const data = await res.json();
        if (res.ok) {
          showToast(data.message, "success");
          fetchPesertaData();
        } else {
          showToast(data.message, "error");
        }
      } catch (err) {
        showToast("Gagal memulai sesi pengerjaan.", "error");
      }
    });
  };

  // File Upload Handlers (Peserta)
  const handleUploadFile = async (type: "policy_brief" | "paparan") => {
    const targetFile = type === "policy_brief" ? pesertaFilePb : pesertaFilePr;
    if (!targetFile || !currentUser) {
      showToast("Pilih berkas yang valid terlebih dahulu!", "error");
      return;
    }

    // Validate extension
    const validPbExts = [".doc", ".docx", ".pdf"];
    const validPrExts = [".pdf", ".ppt", ".pptx"];
    const ext = targetFile.name.substring(targetFile.name.lastIndexOf(".")).toLowerCase();

    if (type === "policy_brief" && !validPbExts.includes(ext)) {
      showToast("Berkas Policy Brief wajib format Word (.doc/.docx) atau PDF!", "error");
      return;
    }
    if (type === "paparan" && !validPrExts.includes(ext)) {
      showToast("Berkas Paparan wajib format PDF atau PowerPoint (.ppt/.pptx)!", "error");
      return;
    }

    setUploadProgress(true);
    try {
      const base64Data = await getBase64(targetFile);
      const res = await fetch("/api/peserta/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nip: currentUser.nip,
          type,
          filename: targetFile.name,
          fileData: base64Data
        })
      });

      const data = await res.json();
      if (res.ok) {
        showToast(data.message, "success");
        if (type === "policy_brief") setPesertaFilePb(null);
        if (type === "paparan") setPesertaFilePr(null);
        fetchPesertaData();
      } else {
        showToast(data.message, "error");
      }
    } catch (e) {
      showToast("Gagal mengunggah berkas ke server.", "error");
    } finally {
      setUploadProgress(false);
    }
  };

  // Evaluator scoring controls
  const handleSelectCandidate = (candidate: User) => {
    setSelectedCandidate(candidate);
    // Find if previous evaluation exists for this pimpinan and stage
    if (!currentUser) return;
    const existing = pimpinanData.evaluations.find(
      e => e.candidateNip === candidate.nip && e.evaluatorNip === currentUser.nip && e.stage === evalActiveStage
    );

    // Get stage aspects to initialize scores
    const currentAspects =
      evalActiveStage === "policy_brief"
        ? PB_SCORE_ASPECTS
        : evalActiveStage === "paparan"
        ? PRESENTATION_SCORE_ASPECTS
        : INTERVIEW_SCORE_ASPECTS;

    const initialScores: Record<string, number> = {};
    currentAspects.forEach(aspect => {
      initialScores[aspect.id] = existing ? existing.scores[aspect.id] || 70 : 70;
    });

    setEvalScores(initialScores);
    setEvalNotes(existing ? existing.notes : "");
  };

  const handleScoreChange = (aspectId: string, value: number) => {
    setEvalScores(prev => ({
      ...prev,
      [aspectId]: value
    }));
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCandidate || !currentUser) {
      showToast("Pilih kandidat peserta terlebih dahulu!", "error");
      return;
    }

    try {
      const res = await fetch("/api/pimpinan/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateNip: selectedCandidate.nip,
          evaluatorNip: currentUser.nip,
          stage: evalActiveStage,
          scores: evalScores,
          notes: evalNotes
        })
      });

      const data = await res.json();
      if (res.ok) {
        showToast(data.message, "success");
        fetchPimpinanData();
      } else {
        showToast(data.message, "error");
      }
    } catch (err) {
      showToast("Gagal menyimpan data penilaian.", "error");
    }
  };

  // Helper calculation for average scores
  const getCandidateAverage = (candidateNip: string, stage: "policy_brief" | "paparan" | "wawancara") => {
    const evals = pimpinanData.evaluations.filter(e => e.candidateNip === candidateNip && e.stage === stage);
    if (evals.length === 0) return "-";

    const totalAvg = evals.reduce((sum: number, ev) => {
      const values = Object.values(ev.scores) as number[];
      const avg = values.reduce((s: number, v: number) => s + v, 0) / (values.length || 1);
      return sum + avg;
    }, 0);

    return (totalAvg / evals.length).toFixed(1);
  };

  // Format Time Left: hh:mm:ss
  const formatTimeLeft = (sec: number) => {
    const hours = Math.floor(sec / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    const seconds = sec % 60;
    return [
      hours.toString().padStart(2, "0"),
      minutes.toString().padStart(2, "0"),
      seconds.toString().padStart(2, "0")
    ].join(":");
  };

  // Filtered lists for rendering
  const filteredUsers = users.filter(
    u =>
      u.nama.toLowerCase().includes(userSearch.toLowerCase()) || u.nip.toLowerCase().includes(userSearch.toLowerCase())
  );

  const idxOfLastUser = userPage * usersPerPage;
  const idxOfFirstUser = idxOfLastUser - usersPerPage;
  const currentUsersPage = filteredUsers.slice(idxOfFirstUser, idxOfLastUser);
  const totalUserPages = Math.ceil(filteredUsers.length / usersPerPage);

  const eligibleParticipantsForTheme = users.filter(
    u => u.role === "peserta" && !themes.some(t => t.targetNip === u.nip)
  );

  const filteredMonitoringList = monitoringList.filter(
    m =>
      m.nama.toLowerCase().includes(uploadSearch.toLowerCase()) ||
      m.nip.toLowerCase().includes(uploadSearch.toLowerCase())
  );

  // Upload submissions filter (Policy Brief & Paparan tabs)
  const filteredUploadSubmissions = allSubmissions.filter(
    sub =>
      sub.type === activeUploadTab &&
      (sub.nama.toLowerCase().includes(uploadSearch.toLowerCase()) ||
        sub.nip.toLowerCase().includes(uploadSearch.toLowerCase()))
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Toast notifications container */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-3 max-w-sm pointer-events-none">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`p-4 rounded-xl shadow-lg flex items-start gap-3 text-white transition-all transform translate-x-0 ${
              t.type === "success"
                ? "bg-emerald-600"
                : t.type === "error"
                ? "bg-rose-600"
                : "bg-blue-600"
            }`}
          >
            {t.type === "success" && <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />}
            {t.type === "error" && <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />}
            {t.type === "info" && <Info className="w-5 h-5 flex-shrink-0 mt-0.5" />}
            <div>
              <p className="text-sm font-medium">{t.message}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Confirmation Modal */}
      {confirmModal && confirmModal.isOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-6">
              <div className="flex items-center gap-3 text-amber-600 mb-4">
                <AlertCircle className="w-6 h-6" />
                <h3 className="text-lg font-bold font-display text-slate-950">{confirmModal.title}</h3>
              </div>
              <p className="text-slate-600 text-sm leading-relaxed">{confirmModal.message}</p>
            </div>
            <div className="px-6 py-4 bg-slate-50 flex justify-end gap-3 border-t border-slate-100">
              <button
                type="button"
                className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
                onClick={() => setConfirmModal(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 shadow-xs transition-all"
                onClick={confirmModal.onConfirm}
              >
                Konfirmasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header Bar */}
      <header className="bg-slate-900 text-white shadow-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center shadow-md">
              <span className="font-display font-black text-slate-950 text-xl tracking-tight">BAS</span>
            </div>
            <div>
              <h1 className="text-lg font-bold font-display tracking-tight flex items-center gap-2">
                Sistem Seleksi Terbuka JPT <span className="text-amber-400 font-normal text-sm">| BASARNAS</span>
              </h1>
              <p className="text-xs text-slate-400">Badan Nasional Pencarian dan Pertolongan</p>
            </div>
          </div>

          {currentUser && (
            <div className="flex items-center gap-4 self-stretch md:self-auto justify-between border-t border-slate-800 md:border-0 pt-3 md:pt-0">
              <div className="text-left md:text-right">
                <p className="text-xs font-medium text-slate-300">{currentUser.nama}</p>
                <div className="flex items-center gap-1 md:justify-end mt-0.5">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                    currentUser.role === "admin"
                      ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                      : currentUser.role === "pimpinan"
                      ? "bg-sky-500/20 text-sky-400 border border-sky-500/30"
                      : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  }`}>
                    {currentUser.role}
                  </span>
                  <span className="text-[10px] text-slate-500">NIP: {currentUser.nip}</span>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-2.5 bg-slate-800 hover:bg-slate-700 hover:text-rose-400 transition-all rounded-xl border border-slate-700/50 flex items-center justify-center"
                title="Keluar dari sistem"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Container */}
      {!currentUser ? (
        /* Login Screen */
        <main className="flex-1 max-w-md w-full mx-auto p-4 flex flex-col justify-center items-center my-10">
          <div className="bg-white p-8 rounded-2xl shadow-xl border border-slate-100 w-full animate-in fade-in slide-in-from-bottom-6 duration-300">
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-3xl bg-slate-900 text-amber-400 flex items-center justify-center mx-auto mb-4 shadow-lg border border-slate-800">
                <Shield className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold font-display text-slate-900 tracking-tight">Seleksi JPT Basarnas</h2>
              <p className="text-sm text-slate-500 mt-1">Portal Ujian Penulisan, Paparan & Wawancara</p>
            </div>

            {authError && (
              <div className="p-3 bg-rose-50 border border-rose-100 text-rose-700 text-xs rounded-xl flex items-center gap-2 mb-4 animate-shake">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Induk Pegawai (NIP)</label>
                <input
                  type="text"
                  required
                  placeholder="Masukkan NIP Anda"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition-all placeholder:text-slate-300"
                  value={loginNip}
                  onChange={(e) => setLoginNip(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  required
                  placeholder="Masukkan Password"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-hidden focus:ring-2 focus:ring-slate-900/10 focus:border-slate-900 transition-all placeholder:text-slate-300"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                disabled={isLoadingAuth}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold shadow-md transition-all flex items-center justify-center gap-2"
              >
                {isLoadingAuth ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <Lock className="w-4 h-4" /> Masuk Aplikasi
                  </>
                )}
              </button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100"></div></div>
              <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-widest text-slate-400 bg-white px-3">Uji Demo Cepat</div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => handleDemoLogin("12345", "password123")}
                className="p-2 border border-amber-500/20 bg-amber-500/5 hover:bg-amber-500/10 rounded-xl text-left text-xs transition-all flex justify-between items-center group"
              >
                <div>
                  <span className="font-bold text-amber-800 block">Masuk sebagai ADMIN</span>
                  <span className="text-[10px] text-slate-500">NIP: 12345 | Pass: password123</span>
                </div>
                <ChevronRight className="w-4 h-4 text-amber-600 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin("19910101", "peserta123")}
                className="p-2 border border-emerald-500/20 bg-emerald-500/5 hover:bg-emerald-500/10 rounded-xl text-left text-xs transition-all flex justify-between items-center group"
              >
                <div>
                  <span className="font-bold text-emerald-800 block">Masuk sebagai PESERTA 1</span>
                  <span className="text-[10px] text-slate-500">NIP: 19910101 | Pass: peserta123</span>
                </div>
                <ChevronRight className="w-4 h-4 text-emerald-600 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => handleDemoLogin("pimpinan1", "pimpinan123")}
                className="p-2 border border-sky-500/20 bg-sky-500/5 hover:bg-sky-500/10 rounded-xl text-left text-xs transition-all flex justify-between items-center group"
              >
                <div>
                  <span className="font-bold text-sky-800 block">Masuk sebagai PIMPINAN (Penilai)</span>
                  <span className="text-[10px] text-slate-500">NIP: pimpinan1 | Pass: pimpinan123</span>
                </div>
                <ChevronRight className="w-4 h-4 text-sky-600 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
          <div className="mt-6 text-center">
            <p className="text-slate-400 text-[10px] tracking-wider uppercase">Hak Cipta © Basarnas 2026. All Rights Reserved.</p>
          </div>
        </main>
      ) : (
        /* Authenticated Dashboard Layout */
        <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col lg:flex-row gap-6">
          
          {/* Side navigation */}
          <aside className="w-full lg:w-64 flex-shrink-0">
            <div className="bg-white rounded-2xl shadow-xs border border-slate-100 p-4 sticky top-6">
              <p className="text-[10px] font-bold tracking-widest uppercase text-slate-400 px-3 mb-3">Menu Navigasi</p>
              
              <nav className="space-y-1">
                {/* Admin Role Side Menu */}
                {currentUser.role === "admin" && (
                  <>
                    <button
                      onClick={() => setActiveMenu("manajemen_user")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        activeMenu === "manajemen_user"
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Users className="w-4 h-4" /> Manajemen Pengguna
                    </button>

                    <button
                      onClick={() => setActiveMenu("manajemen_tema")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        activeMenu === "manajemen_tema"
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <BookOpen className="w-4 h-4" /> Tema Policy Brief
                    </button>

                    <button
                      onClick={() => setActiveMenu("monitoring_timer")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        activeMenu === "monitoring_timer"
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Clock className="w-4 h-4" /> Monitoring Menulis
                    </button>

                    <button
                      onClick={() => setActiveMenu("monitoring_unggahan")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        activeMenu === "monitoring_unggahan"
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Upload className="w-4 h-4" /> Monitoring Unggahan
                    </button>
                  </>
                )}

                {/* Participant Role Side Menu */}
                {currentUser.role === "peserta" && (
                  <>
                    <button
                      onClick={() => setActiveMenu("policy_brief")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        activeMenu === "policy_brief"
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <FileSignature className="w-4 h-4" /> Penulisan Policy Brief
                    </button>

                    <button
                      onClick={() => setActiveMenu("unggahan_paparan")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        activeMenu === "unggahan_paparan"
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <FileCheck className="w-4 h-4" /> Menu Paparan (Presentasi)
                    </button>
                  </>
                )}

                {/* Pimpinan / Evaluator Side Menu */}
                {currentUser.role === "pimpinan" && (
                  <>
                    <button
                      onClick={() => setActiveMenu("monitoring_unggahan")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        activeMenu === "monitoring_unggahan"
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Eye className="w-4 h-4" /> Monitoring Unggahan
                    </button>

                    <button
                      onClick={() => setActiveMenu("penilaian")}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left ${
                        activeMenu === "penilaian"
                          ? "bg-slate-900 text-white shadow-md"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`}
                    >
                      <Award className="w-4 h-4" /> Menu Penilaian JPT
                    </button>
                  </>
                )}
              </nav>

              <div className="mt-8 pt-4 border-t border-slate-100 text-center">
                <p className="text-[10px] text-slate-400">Server Time Synchronized</p>
                <div className="flex items-center justify-center gap-1.5 mt-1 text-xs text-slate-600 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-slow"></span>
                  <span>100% Online</span>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Workspace Area */}
          <main className="flex-1 bg-white rounded-2xl shadow-xs border border-slate-100 p-6 overflow-hidden">
            
            {/* ADMIN VIEW: USER MANAGEMENT */}
            {currentUser.role === "admin" && activeMenu === "manajemen_user" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold font-display text-slate-900">Manajemen Pengguna Aplikasi</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Kelola data login NIP, Password, dan Hak Akses seleksi.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Create / Edit Form */}
                  <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      {editingNip ? "Edit Pengguna" : "Tambah Pengguna Baru"}
                    </h3>

                    <form onSubmit={handleSaveUser} className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wide">NIP Pegawai</label>
                        <input
                          type="text"
                          required
                          disabled={!!editingNip}
                          className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-slate-900 bg-white disabled:bg-slate-100"
                          value={userFormNip}
                          onChange={(e) => setUserFormNip(e.target.value)}
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wide">Nama Pegawai</label>
                        <input
                          type="text"
                          required
                          className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-slate-900 bg-white"
                          value={userFormNama}
                          onChange={(e) => setUserFormNama(e.target.value)}
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wide">Password</label>
                        <input
                          type="password"
                          required={!editingNip}
                          placeholder={editingNip ? "Kosongkan jika tidak diubah" : "Password login"}
                          className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-slate-900 bg-white"
                          value={userFormPassword}
                          onChange={(e) => setUserFormPassword(e.target.value)}
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wide">Peran (Role)</label>
                        <select
                          className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-slate-900 bg-white"
                          value={userFormRole}
                          onChange={(e) => setUserFormRole(e.target.value as any)}
                        >
                          <option value="peserta">Peserta (User)</option>
                          <option value="pimpinan">Pimpinan (Evaluator)</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </div>

                      <div className="pt-2 flex gap-2">
                        <button
                          type="submit"
                          className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                        >
                          {editingNip ? "Simpan Perubahan" : "Simpan Pengguna"}
                        </button>
                        {editingNip && (
                          <button
                            type="button"
                            onClick={clearUserForm}
                            className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                          >
                            Batal
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  {/* Users Table */}
                  <div className="lg:col-span-2 space-y-4">
                    <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-3 py-2">
                      <Search className="w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Cari berdasarkan NIP atau nama pegawai..."
                        className="w-full text-xs text-slate-800 focus:outline-hidden placeholder:text-slate-400"
                        value={userSearch}
                        onChange={(e) => {
                          setUserSearch(e.target.value);
                          setUserPage(1);
                        }}
                      />
                    </div>

                    <div className="border border-slate-100 rounded-2xl overflow-hidden bg-white">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-100">
                            <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Pegawai</th>
                            <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Peran</th>
                            <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {currentUsersPage.length > 0 ? (
                            currentUsersPage.map((u) => (
                              <tr key={u.nip} className="hover:bg-slate-50/50">
                                <td className="p-3">
                                  <p className="text-xs font-bold text-slate-900">{u.nama}</p>
                                  <p className="text-[10px] text-slate-400">NIP. {u.nip}</p>
                                </td>
                                <td className="p-3">
                                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                    u.role === "admin"
                                      ? "bg-amber-100 text-amber-800 border border-amber-200"
                                      : u.role === "pimpinan"
                                      ? "bg-sky-100 text-sky-800 border border-sky-200"
                                      : "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                  }`}>
                                    {u.role}
                                  </span>
                                </td>
                                <td className="p-3 text-right">
                                  <div className="flex justify-end gap-1.5">
                                    <button
                                      onClick={() => handleEditUser(u)}
                                      className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                                      title="Edit pengguna"
                                    >
                                      <FileSignature className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteUser(u.nip, u.nama)}
                                      disabled={u.nip === currentUser.nip}
                                      className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
                                      title="Hapus pengguna"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={3} className="p-8 text-center text-slate-400 text-xs">
                                Tidak ada data pegawai ditemukan.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination Controls */}
                    {totalUserPages > 1 && (
                      <div className="flex justify-between items-center px-2">
                        <p className="text-[10px] text-slate-400 font-medium">
                          Halaman {userPage} dari {totalUserPages}
                        </p>
                        <div className="flex gap-1">
                          <button
                            disabled={userPage === 1}
                            onClick={() => setUserPage(p => p - 1)}
                            className="px-3 py-1 bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-semibold transition-all disabled:opacity-40"
                          >
                            Sebelumnya
                          </button>
                          <button
                            disabled={userPage === totalUserPages}
                            onClick={() => setUserPage(p => p + 1)}
                            className="px-3 py-1 bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-700 rounded-lg text-[10px] font-semibold transition-all disabled:opacity-40"
                          >
                            Berikutnya
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ADMIN VIEW: POLICY BRIEF THEMES SETUP */}
            {currentUser.role === "admin" && activeMenu === "manajemen_tema" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold font-display text-slate-900">Manajemen Tema Policy Brief</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Tentukan tema penulisan essai dan lampirkan berkas format acuan untuk peserta.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Setup Theme Form */}
                  <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                      Tentukan Tema Baru
                    </h3>

                    <form onSubmit={handleSaveTheme} className="space-y-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wide">Pilih Peserta Sasaran</label>
                        <select
                          required
                          className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-slate-900 bg-white"
                          value={themeFormNip}
                          onChange={(e) => setThemeFormNip(e.target.value)}
                        >
                          <option value="">-- Pilih Peserta --</option>
                          {eligibleParticipantsForTheme.map((p) => (
                            <option key={p.nip} value={p.nip}>
                              {p.nama} (NIP. {p.nip})
                            </option>
                          ))}
                          {users
                            .filter((u) => u.role === "peserta" && themes.some((t) => t.targetNip === u.nip))
                            .map((p) => (
                              <option key={p.nip} value={p.nip}>
                                {p.nama} (Sudah ada Tema - Akan Ditimpa)
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wide">Judul Tema Policy Brief (Essai)</label>
                        <textarea
                          required
                          rows={3}
                          placeholder="Tulis topik atau studi kasus secara detail..."
                          className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-slate-900 bg-white"
                          value={themeFormTitle}
                          onChange={(e) => setThemeFormTitle(e.target.value)}
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wide">Durasi Penulisan (Menit)</label>
                        <input
                          type="number"
                          required
                          min={5}
                          className="w-full mt-1 px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-slate-900 bg-white"
                          value={themeFormDuration}
                          onChange={(e) => setThemeFormDuration(e.target.value)}
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-700 uppercase tracking-wide">
                          Unggah Format Acuan (.doc / .docx)
                        </label>
                        <input
                          type="file"
                          ref={themeFileRef}
                          accept=".doc,.docx"
                          className="w-full mt-1 text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-slate-200 file:text-slate-800 hover:file:bg-slate-300 file:cursor-pointer"
                          onChange={handleGuideFileChange}
                        />
                        {themeFormFile && (
                          <p className="text-[10px] text-emerald-600 font-medium mt-1 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> {themeFormFile.name} siap diunggah
                          </p>
                        )}
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
                        >
                          Simpan Tema & Format
                        </button>
                      </div>
                    </form>
                  </div>

                  {/* Created Themes Table */}
                  <div className="lg:col-span-2 space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">Daftar Tema Aktif</h3>
                    
                    <div className="border border-slate-100 rounded-2xl overflow-hidden bg-white">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-100">
                            <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Peserta</th>
                            <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Tema Penulisan</th>
                            <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Berkas Acuan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {themes.length > 0 ? (
                            themes.map((t) => (
                              <tr key={t.targetNip} className="hover:bg-slate-50/50">
                                <td className="p-3 whitespace-nowrap">
                                  <p className="text-xs font-bold text-slate-900">{t.targetNama}</p>
                                  <p className="text-[10px] text-slate-400">NIP. {t.targetNip}</p>
                                </td>
                                <td className="p-3">
                                  <p className="text-xs text-slate-800 leading-relaxed font-medium">{t.theme}</p>
                                  <p className="text-[10px] text-amber-600 font-bold mt-1">Durasi: {t.duration} Menit</p>
                                </td>
                                <td className="p-3 whitespace-nowrap">
                                  {t.guideFileName ? (
                                    <div className="flex flex-col gap-1 items-start">
                                      <span className="text-[10px] text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 font-mono truncate max-w-xs block">
                                        {t.guideFileName}
                                      </span>
                                      <a
                                        href={`/api/download-guide/${t.targetNip}`}
                                        className="text-[10px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
                                      >
                                        <Download className="w-3 h-3" /> Unduh Berkas
                                      </a>
                                    </div>
                                  ) : (
                                    <span className="text-[10px] text-slate-400 italic">Format Standar</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={3} className="p-8 text-center text-slate-400 text-xs">
                                Belum ada tema ujian JPT yang ditentukan.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ADMIN VIEW: MONITORING ACTIVE TIMERS */}
            {currentUser.role === "admin" && activeMenu === "monitoring_timer" && (
              <div className="space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-lg font-bold font-display text-slate-900">Monitoring Sesi Ujian & Hitung Mundur</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Pantau jalannya penulisan essai (Policy Brief) real-time berdasarkan pencatatan server.</p>
                  </div>
                  <button
                    onClick={fetchAdminData}
                    className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all border border-slate-200 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Segarkan Layar
                  </button>
                </div>

                <div className="border border-slate-100 rounded-2xl overflow-hidden bg-white">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Nama / NIP</th>
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Tema & Durasi</th>
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Pencatatan Waktu</th>
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Status Sesi</th>
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {monitoringList.length > 0 ? (
                        monitoringList.map((m) => {
                          const isWriting = m.status === "menulis";
                          return (
                            <tr key={m.nip} className="hover:bg-slate-50/50">
                              <td className="p-3">
                                <p className="text-xs font-bold text-slate-900">{m.nama}</p>
                                <p className="text-[10px] text-slate-400">NIP. {m.nip}</p>
                              </td>
                              <td className="p-3">
                                <p className="text-xs text-slate-700 max-w-sm font-medium line-clamp-1" title={m.theme}>
                                  {m.theme}
                                </p>
                                <span className="text-[10px] font-semibold text-amber-600 block mt-0.5">Durasi: {m.duration} Menit</span>
                              </td>
                              <td className="p-3 text-xs text-slate-600">
                                {m.startTime ? (
                                  <div className="space-y-0.5 text-[10px]">
                                    <p><span className="font-semibold text-slate-500">Mulai:</span> {new Date(m.startTime).toLocaleTimeString("id-ID")}</p>
                                    <p><span className="font-semibold text-slate-500">Selesai:</span> {new Date(m.endTime!).toLocaleTimeString("id-ID")}</p>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-slate-400 italic">Belum tercatat</span>
                                )}
                              </td>
                              <td className="p-3">
                                {m.status === "belum_mulai" && (
                                  <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200">
                                    Belum Mulai
                                  </span>
                                )}
                                {m.status === "menulis" && (
                                  <div className="flex flex-col gap-1 items-start">
                                    <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1 animate-pulse-slow">
                                      <Timer className="w-3 h-3" /> Sedang Menulis
                                    </span>
                                    <span className="text-xs font-bold font-mono text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded">
                                      Sisa {formatTimeLeft(m.timeLeftSeconds)}
                                    </span>
                                  </div>
                                )}
                                {m.status === "selesai" && (
                                  <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-200">
                                    Waktu Habis / Selesai
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => handleResetTimer(m.nip, m.nama)}
                                  disabled={m.status === "belum_mulai"}
                                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 hover:text-amber-700 text-slate-600 rounded-lg text-[10px] font-semibold border border-slate-200 transition-colors disabled:opacity-40 disabled:hover:text-slate-600"
                                  title="Reset sesi pengerjaan kembali ke Belum Mulai"
                                >
                                  Reset Status
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-slate-400 text-xs">
                            Belum ada peserta ujian JPT terdaftar di sistem.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ADMIN / PIMPINAN VIEW: MONITORING UGGAGAN */}
            {((currentUser.role === "admin" && activeMenu === "monitoring_unggahan") ||
              (currentUser.role === "pimpinan" && activeMenu === "monitoring_unggahan")) && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold font-display text-slate-900">Monitoring Unduh Berkas Peserta</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {currentUser.role === "admin"
                      ? "Pantau dan kelola berkas naskah policy brief dan slide paparan presentasi para calon JPT."
                      : "Pantau dan unduh berkas policy brief dan paparan presentasi calon JPT untuk proses penilaian."}
                  </p>
                </div>

                {/* Filter and Search Bar */}
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                  {/* Two tabs */}
                  <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start">
                    <button
                      onClick={() => setActiveUploadTab("policy_brief")}
                      className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        activeUploadTab === "policy_brief"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Naskah Policy Brief (Essai)
                    </button>
                    <button
                      onClick={() => setActiveUploadTab("paparan")}
                      className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        activeUploadTab === "paparan"
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      Bahan Paparan (Presentasi)
                    </button>
                  </div>

                  <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-3 py-2 sm:max-w-xs w-full">
                    <Search className="w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Cari nama atau NIP peserta..."
                      className="w-full text-xs text-slate-800 focus:outline-hidden placeholder:text-slate-400"
                      value={uploadSearch}
                      onChange={(e) => setUploadSearch(e.target.value)}
                    />
                  </div>
                </div>

                {/* Submissions list Table */}
                <div className="border border-slate-100 rounded-2xl overflow-hidden bg-white">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Nama / NIP</th>
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Nama Berkas</th>
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">Waktu Unggah</th>
                        <th className="p-3 text-[10px] font-bold uppercase tracking-wider text-slate-500 text-right">Berkas & Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUploadSubmissions.length > 0 ? (
                        filteredUploadSubmissions.map((sub) => (
                          <tr key={`${sub.nip}-${sub.type}`} className="hover:bg-slate-50/50">
                            <td className="p-3">
                              <p className="text-xs font-bold text-slate-900">{sub.nama}</p>
                              <p className="text-[10px] text-slate-400">NIP. {sub.nip}</p>
                            </td>
                            <td className="p-3">
                              <span className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-100 px-2 py-1 rounded block max-w-sm truncate">
                                {sub.filename}
                              </span>
                            </td>
                            <td className="p-3 text-xs text-slate-500 whitespace-nowrap">
                              {new Date(sub.uploadedAt).toLocaleString("id-ID", {
                                dateStyle: "medium",
                                timeStyle: "short"
                              })}
                            </td>
                            <td className="p-3 text-right">
                              <div className="flex justify-end items-center gap-1">
                                <a
                                  href={`/api/download/${sub.nip}/${sub.type}`}
                                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[10px] font-semibold shadow-xs flex items-center gap-1"
                                >
                                  <Download className="w-3.5 h-3.5" /> Unduh
                                </a>
                                {currentUser.role === "admin" && (
                                  <button
                                    onClick={() => handleDeleteUpload(sub.nip, sub.type, sub.filename)}
                                    className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                                    title="Hapus berkas ini"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="p-8 text-center text-slate-400 text-xs">
                            Belum ada berkas yang diunggah untuk kategori ini.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* PARTICIPANT VIEW: WRITE POLICY BRIEF */}
            {currentUser.role === "peserta" && activeMenu === "policy_brief" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold font-display text-slate-900">Penulisan Naskah Policy Brief (Essai)</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Ujian analisis kebijakan, sintesis pemecahan masalah Basarnas, dan orisinalitas pemikiran.</p>
                </div>

                {!pesertaTheme ? (
                  <div className="p-8 border border-dashed border-slate-200 rounded-3xl text-center bg-slate-50 max-w-lg mx-auto">
                    <BookOpen className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                    <h3 className="text-sm font-bold text-slate-900">Ujian Belum Dibuka</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Tema ujian dan durasi penulisan Anda belum ditentukan oleh Admin Kepegawaian Basarnas. Hubungi Sekretariat Panitia Seleksi untuk informasi lebih lanjut.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* Theme and Instructions Box */}
                    <div className="lg:col-span-2 space-y-6">
                      <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 space-y-4">
                        <div>
                          <span className="px-2 py-0.5 bg-amber-500/15 text-amber-700 text-[10px] font-bold rounded-md border border-amber-500/25">
                            TEMA UJIAN ANDA
                          </span>
                          <h3 className="text-base font-bold font-display text-slate-900 mt-2 leading-relaxed">
                            {pesertaTheme.theme}
                          </h3>
                        </div>

                        <div className="pt-2 border-t border-slate-200/60 flex flex-wrap gap-4 text-xs text-slate-600">
                          <p><span className="font-bold text-slate-800">Durasi Pengerjaan:</span> {pesertaTheme.duration} Menit</p>
                          {pesertaTheme.guideFileName && (
                            <p className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-800">Format Acuan:</span>
                              <a
                                href={`/api/download-guide/${currentUser.nip}`}
                                className="text-blue-600 hover:underline font-semibold flex items-center gap-0.5"
                              >
                                <Download className="w-3.5 h-3.5" /> Unduh Panduan (.docx)
                              </a>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Workspace Controls */}
                      {pesertaTimer?.status === "belum_mulai" && (
                        <div className="p-6 border border-amber-100 bg-amber-500/5 rounded-2xl text-center space-y-4 max-w-md mx-auto">
                          <Timer className="w-10 h-10 text-amber-600 mx-auto animate-pulse-slow" />
                          <div className="space-y-1">
                            <h4 className="text-sm font-bold text-slate-900">Konfirmasi Mulai Ujian</h4>
                            <p className="text-xs text-slate-500">
                              Waktu ujian akan dihitung langsung oleh server secara nonstop selama {pesertaTheme.duration} menit sejak tombol di bawah diklik.
                            </p>
                          </div>
                          <button
                            onClick={handleStartWriting}
                            className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-md transition-colors"
                          >
                            Mulai Menulis Sekarang
                          </button>
                        </div>
                      )}

                      {pesertaTimer?.status === "menulis" && (
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                          <div className="flex items-center gap-3 text-emerald-600">
                            <Clock className="w-5 h-5 animate-pulse-slow" />
                            <h4 className="text-xs font-bold uppercase tracking-wider">Sesi Pengerjaan Sedang Berlangsung</h4>
                          </div>

                          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                              <p className="text-xs text-slate-500">Sisa waktu pengerjaan Anda:</p>
                              <p className="text-2xl font-black font-mono text-slate-900 mt-1">
                                {formatTimeLeft(timeLeft)}
                              </p>
                            </div>

                            <div className="text-[10px] text-slate-400 space-y-0.5 md:text-right">
                              <p>Mulai: {new Date(pesertaTimer.startTime!).toLocaleTimeString("id-ID")}</p>
                              <p>Batas Akhir: {new Date(pesertaTimer.endTime!).toLocaleTimeString("id-ID")}</p>
                            </div>
                          </div>

                          {/* File Upload Box */}
                          <div className="space-y-2">
                            <label className="block text-xs font-bold text-slate-700">Unggah Hasil Policy Brief (Word/PDF)</label>
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                              <input
                                type="file"
                                accept=".doc,.docx,.pdf"
                                className="flex-1 text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-slate-200 file:text-slate-800 hover:file:bg-slate-300 file:cursor-pointer"
                                onChange={(e) => setPesertaFilePb(e.target.files ? e.target.files[0] : null)}
                              />
                              <button
                                onClick={() => handleUploadFile("policy_brief")}
                                disabled={!pesertaFilePb || uploadProgress}
                                className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1"
                              >
                                {uploadProgress ? <RefreshCw className="w-3 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Unggah Berkas
                              </button>
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1">
                              * Format diperbolehkan: Word (.doc/.docx) atau PDF. Sisa waktu penulisan dapat digunakan untuk mengganti atau memperbaiki berkas unggahan Anda.
                            </p>
                          </div>
                        </div>
                      )}

                      {pesertaTimer?.status === "selesai" && (
                        <div className="p-6 border border-rose-100 bg-rose-50/20 rounded-2xl text-center space-y-3">
                          <Lock className="w-10 h-10 text-rose-600 mx-auto" />
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">Sesi Ujian Telah Ditutup</h4>
                            <p className="text-xs text-slate-500 mt-1">
                              Batas waktu pengerjaan ujian Anda sudah habis. Formulir unggahan dikunci otomatis oleh sistem server.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Quick guidelines sidebar */}
                    <div className="space-y-4">
                      <div className="bg-slate-900 text-white rounded-2xl p-5 space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                          <Info className="w-3.5 h-3.5" /> Panduan Pelaksanaan
                        </h4>
                        <ul className="space-y-2 text-[10px] text-slate-300 list-disc list-inside leading-relaxed">
                          <li>Gunakan format penulisan yang telah diunduh demi keseragaman aspek tata bahasa.</li>
                          <li>Naskah yang diunggah harus orisinal, bebas dari plagiarisme.</li>
                          <li>Pastikan koneksi internet stabil terutama di 10 menit terakhir sebelum batas waktu ujian habis.</li>
                          <li>Perubahan naskah dilarang setelah hitung mundur selesai atau ditutup.</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PARTICIPANT VIEW: PRESENTATION SLIDE UPLOAD */}
            {currentUser.role === "peserta" && activeMenu === "unggahan_paparan" && (
              <div className="space-y-6 max-w-2xl">
                <div>
                  <h2 className="text-lg font-bold font-display text-slate-900">Unggah Berkas Bahan Paparan (Presentasi)</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Unggah slide presentasi JPT yang akan dipaparkan di hadapan dewan penilai.</p>
                </div>

                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">Unggah Berkas Paparan</h3>
                    <p className="text-xs text-slate-500">
                      Format berkas yang didukung adalah PDF atau PowerPoint (.ppt / .pptx) dengan ukuran maksimal 10MB.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                    <input
                      type="file"
                      accept=".pdf,.ppt,.pptx"
                      className="flex-1 text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-slate-200 file:text-slate-800 hover:file:bg-slate-300 file:cursor-pointer"
                      onChange={(e) => setPesertaFilePr(e.target.files ? e.target.files[0] : null)}
                    />
                    <button
                      onClick={() => handleUploadFile("paparan")}
                      disabled={!pesertaFilePr || uploadProgress}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1 shadow-xs"
                    >
                      {uploadProgress ? <RefreshCw className="w-3 animate-spin" /> : <Upload className="w-3.5 h-3.5" />} Unggah Slide
                    </button>
                  </div>
                </div>

                <div className="p-5 border border-slate-100 rounded-2xl bg-white space-y-3">
                  <h4 className="text-xs font-bold text-slate-900">Status Bahan Paparan</h4>
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <FileCheck className="w-5 h-5 text-emerald-600" />
                      <div>
                        <p className="font-bold text-slate-800">Berkas Paparan Presentasi</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">Sesi paparan ditutup otomatis saat wawancara dimulai.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* PIMPINAN VIEW: CANDIDATES ASSESSMENT */}
            {currentUser.role === "pimpinan" && activeMenu === "penilaian" && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold font-display text-slate-900">Penilaian Kompetensi Calon JPT</h2>
                  <p className="text-xs text-slate-500 mt-0.5">Berikan penilaian objektif pada tahap Policy Brief, Paparan Presentasi, dan Wawancara.</p>
                </div>

                {/* Submenu Tahap Penilaian */}
                <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 self-start max-w-md">
                  <button
                    onClick={() => {
                      setEvalActiveStage("policy_brief");
                      setSelectedCandidate(null);
                    }}
                    className={`flex-1 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      evalActiveStage === "policy_brief"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Policy Brief
                  </button>
                  <button
                    onClick={() => {
                      setEvalActiveStage("paparan");
                      setSelectedCandidate(null);
                    }}
                    className={`flex-1 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      evalActiveStage === "paparan"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Paparan
                  </button>
                  <button
                    onClick={() => {
                      setEvalActiveStage("wawancara");
                      setSelectedCandidate(null);
                    }}
                    className={`flex-1 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      evalActiveStage === "wawancara"
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Wawancara
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Candidates List Column */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-3 py-2">
                      <Search className="w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Cari kandidat..."
                        className="w-full text-xs text-slate-800 focus:outline-hidden placeholder:text-slate-400"
                        value={pimpinanSearch}
                        onChange={(e) => setPimpinanSearch(e.target.value)}
                      />
                    </div>

                    <div className="border border-slate-100 rounded-2xl overflow-hidden bg-white">
                      <div className="p-3 bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Kandidat Peserta
                      </div>
                      <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                        {pimpinanData.candidates
                          .filter(c => c.nama.toLowerCase().includes(pimpinanSearch.toLowerCase()) || c.nip.includes(pimpinanSearch))
                          .map((c) => {
                            const isSelected = selectedCandidate?.nip === c.nip;
                            const score = getCandidateAverage(c.nip, evalActiveStage);
                            return (
                              <button
                                key={c.nip}
                                onClick={() => handleSelectCandidate(c)}
                                className={`w-full p-3 text-left transition-all flex justify-between items-center ${
                                  isSelected ? "bg-slate-900 text-white" : "hover:bg-slate-50"
                                }`}
                              >
                                <div>
                                  <p className={`text-xs font-bold ${isSelected ? "text-white" : "text-slate-900"}`}>{c.nama}</p>
                                  <p className={`text-[10px] ${isSelected ? "text-slate-400" : "text-slate-400"}`}>NIP. {c.nip}</p>
                                </div>
                                <div className="text-right">
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                                    isSelected
                                      ? "bg-slate-800 text-amber-400 border border-slate-700"
                                      : "bg-slate-100 text-slate-800 border border-slate-200"
                                  }`}>
                                    Nilai: {score}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  </div>

                  {/* Rating Panel Column */}
                  <div className="lg:col-span-2">
                    {!selectedCandidate ? (
                      <div className="p-8 border border-slate-200/60 rounded-3xl text-center bg-slate-50 h-full flex flex-col justify-center items-center">
                        <Award className="w-12 h-12 text-slate-300 mb-3" />
                        <h4 className="text-sm font-bold text-slate-800">Formulir Penilaian JPT</h4>
                        <p className="text-xs text-slate-400 max-w-sm mt-1">
                          Pilih nama kandidat peserta di kolom sebelah kiri untuk memuat form parameter penilaian dan catatan komentar evaluasi.
                        </p>
                      </div>
                    ) : (
                      <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-6">
                        <div className="flex justify-between items-start border-b border-slate-200/60 pb-4">
                          <div>
                            <span className="px-2 py-0.5 bg-slate-900 text-white text-[9px] font-bold rounded uppercase tracking-wider">
                              Tahap: {evalActiveStage.replace("_", " ")}
                            </span>
                            <h3 className="text-sm font-bold font-display text-slate-900 mt-1">
                              {selectedCandidate.nama}
                            </h3>
                            <p className="text-[10px] text-slate-500">NIP. {selectedCandidate.nip}</p>
                          </div>

                          {/* Try to look up if the candidate uploaded files of this stage to allow easy reading */}
                          {evalActiveStage !== "wawancara" && (
                            <div>
                              {allSubmissions.some(s => s.nip === selectedCandidate.nip && s.type === evalActiveStage) ? (
                                <a
                                  href={`/api/download/${selectedCandidate.nip}/${evalActiveStage}`}
                                  className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 shadow-xs transition-colors"
                                >
                                  <Download className="w-3.5 h-3.5" /> Unduh Berkas Peserta
                                </a>
                              ) : (
                                <span className="text-[10px] text-slate-400 italic">Belum mengunggah berkas</span>
                              )}
                            </div>
                          )}
                        </div>

                        <form onSubmit={handleSaveEvaluation} className="space-y-4">
                          <div className="space-y-4 bg-white p-4 rounded-xl border border-slate-200/60">
                            <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-700 mb-2">Parameter Aspek Penilaian</h4>
                            
                            {(evalActiveStage === "policy_brief"
                              ? PB_SCORE_ASPECTS
                              : evalActiveStage === "paparan"
                              ? PRESENTATION_SCORE_ASPECTS
                              : INTERVIEW_SCORE_ASPECTS
                            ).map((aspect) => (
                              <div key={aspect.id} className="space-y-1.5">
                                <div className="flex justify-between text-xs font-semibold text-slate-800">
                                  <span>{aspect.label}</span>
                                  <span className="text-blue-600 font-mono font-bold">{evalScores[aspect.id] || 70}</span>
                                </div>
                                <div className="flex items-center gap-3">
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    step={1}
                                    className="w-full accent-slate-900 cursor-pointer"
                                    value={evalScores[aspect.id] || 70}
                                    onChange={(e) => handleScoreChange(aspect.id, parseInt(e.target.value))}
                                  />
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    className="w-12 text-center text-xs border border-slate-200 rounded px-1 py-0.5 font-mono"
                                    value={evalScores[aspect.id] || 70}
                                    onChange={(e) => {
                                      const v = Math.min(100, Math.max(0, parseInt(e.target.value) || 0));
                                      handleScoreChange(aspect.id, v);
                                    }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">Rekomendasi / Catatan Penilai</label>
                            <textarea
                              rows={3}
                              placeholder="Tuliskan catatan komentar penguatan kompetensi atau rekomendasi hasil seleksi..."
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-1 focus:ring-slate-900 bg-white"
                              value={evalNotes}
                              onChange={(e) => setEvalNotes(e.target.value)}
                            />
                          </div>

                          <button
                            type="submit"
                            className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
                          >
                            Simpan Hasil Penilaian
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

          </main>
        </div>
      )}
    </div>
  );
}
