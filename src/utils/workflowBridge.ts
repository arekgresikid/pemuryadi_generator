/**
 * Workflow Bridge — Alur Kerja Terhubung (Sekali Isi, Nyambung ke Semua Dokumen)
 * Mengirim konteks (jenjang, fase, kelas, mapel, topik, tujuanPembelajaran) antar-tab
 * melalui sessionStorage + CustomEvent 'navigateTab'.
 */

export interface WorkflowHandoffPayload {
  source: string;
  targetTab: 'worksheet' | 'buat-soal' | 'kktp';
  jenjang?: string;
  fase?: string;
  kelas?: string;
  semester?: string;
  mapel?: string;
  topik?: string;
  tujuanPembelajaran?: string[];
  ringkasanMateri?: string;
  timestamp: number;
}

const HANDOFF_STORAGE_KEY = 'digen_workflow_handoff';

export function navigateWithWorkflowHandoff(
  targetTab: WorkflowHandoffPayload['targetTab'],
  payload: Omit<WorkflowHandoffPayload, 'targetTab' | 'timestamp'>
): void {
  try {
    const fullPayload: WorkflowHandoffPayload = {
      ...payload,
      targetTab,
      timestamp: Date.now()
    };
    sessionStorage.setItem(HANDOFF_STORAGE_KEY, JSON.stringify(fullPayload));
    window.dispatchEvent(new CustomEvent('navigateTab', { detail: targetTab }));
  } catch (e) {
    console.error('Workflow handoff error:', e);
    window.dispatchEvent(new CustomEvent('navigateTab', { detail: targetTab }));
  }
}

export function consumeWorkflowHandoff(expectedTab: WorkflowHandoffPayload['targetTab']): WorkflowHandoffPayload | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkflowHandoffPayload;
    // Hanya konsumsi jika cocok dengan tab tujuan dan belum kedaluwarsa (maks 5 menit)
    if (parsed.targetTab !== expectedTab) return null;
    if (Date.now() - (parsed.timestamp || 0) > 5 * 60 * 1000) {
      sessionStorage.removeItem(HANDOFF_STORAGE_KEY);
      return null;
    }
    sessionStorage.removeItem(HANDOFF_STORAGE_KEY);
    return parsed;
  } catch {
    return null;
  }
}
