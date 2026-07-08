export interface User {
  nip: string;
  nama: string;
  role: "admin" | "peserta" | "komite_talenta";
  password?: string;
}

export interface Theme {
  targetNip: string;
  targetNama: string;
  theme: string;
  duration: number; // in minutes
  guideFileName?: string;
}

export interface TimerState {
  nip: string;
  status: "belum_mulai" | "menulis" | "selesai";
  startTime?: string;
  endTime?: string;
  timeLeftSeconds?: number;
}

export interface Submission {
  nip: string;
  nama: string;
  type: "policy_brief" | "paparan";
  filename: string;
  uploadedAt: string;
  driveFileId?: string;
  driveFileUrl?: string;
}

export interface GoogleConfig {
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  folderId?: string;
  isConnected?: boolean;
}

export interface Evaluation {
  id: string;
  candidateNip: string;
  candidateNama: string;
  evaluatorNip: string;
  evaluatorNama: string;
  stage: "policy_brief" | "paparan" | "wawancara";
  scores: Record<string, number>;
  notes: string;
  updatedAt: string;
}

export interface MonitoringStatus {
  nip: string;
  nama: string;
  theme: string;
  duration: number;
  status: "belum_mulai" | "menulis" | "selesai";
  startTime: string | null;
  endTime: string | null;
  timeLeftSeconds: number;
  hasUploadedPb: boolean;
  pbFileName: string | null;
  pbUploadedAt: string | null;
  hasUploadedPaparan: boolean;
  paparanFileName: string | null;
  paparanUploadedAt: string | null;
}

export const PB_SCORE_ASPECTS = [
  { id: "orisinalitas", label: "Orisinalitas & Aktualisasi Gagasan", weight: 25 },
  { id: "analisis", label: "Kedalaman Analisis Masalah", weight: 30 },
  { id: "rekomendasi", label: "Kekonkretan Rekomendasi Kebijakan", weight: 30 },
  { id: "sistematika", label: "Sistematika & Tata Bahasa Penulisan", weight: 15 },
];

export const PRESENTATION_SCORE_ASPECTS = [
  { id: "komunikasi", label: "Kemampuan Komunikasi & Retorika", weight: 25 },
  { id: "penguasaan", label: "Penguasaan Materi & Pengambilan Keputusan", weight: 35 },
  { id: "sistematika_paparan", label: "Sistematika & Estetika Slide Paparan", weight: 20 },
  { id: "ketepatan", label: "Ketepatan Waktu & Keefektifan Penyampaian", weight: 20 },
];

export const INTERVIEW_SCORE_ASPECTS = [
  { id: "integritas", label: "Integritas & Etika Kepemimpinan", weight: 30 },
  { id: "visioner", label: "Wawasan Visioner & Pemecahan Masalah", weight: 30 },
  { id: "kerjasama", label: "Kolaborasi & Manajemen Hubungan Kerja", weight: 20 },
  { id: "resiliensi", label: "Kemampuan Resiliensi & Pengambilan Keputusan", weight: 20 },
];
