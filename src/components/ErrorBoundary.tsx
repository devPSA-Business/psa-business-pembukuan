import React from 'react';
import { AlertTriangle, Download, RotateCcw } from 'lucide-react';
import { downloadFile, toDateInputValue } from '../utils/format';
import { readRawBackupFromStorage } from '../domain/bookkeeping/storage';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi gangguan saat memuat tampilan.',
    };
  }

  handleEmergencyExport = () => {
    const raw = readRawBackupFromStorage();
    if (!raw) return;
    downloadFile(
      raw,
      `psa-business-darurat-${toDateInputValue()}.json`,
      'application/json'
    );
  };

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    const hasLocalBackup = Boolean(readRawBackupFromStorage());

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F6F3] px-4 py-10 text-[#14171A]">
        <div className="w-full max-w-md rounded-xl border border-[#E4E2DA] bg-white p-6 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B42318]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="mt-4 text-lg font-bold tracking-tight text-[#14171A]">
            Tampilan mengalami gangguan
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5A6169]">
            Data pembukuan Anda tetap tersimpan di perangkat ini. Anda bisa mengunduh salinan
            cadangan darurat terlebih dahulu, lalu muat ulang halaman.
          </p>
          {this.state.errorMessage && (
            <p className="mt-3 rounded-lg bg-[#FAF9F6] px-3 py-2 text-xs text-[#5A6169]">
              Detail: {this.state.errorMessage}
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2.5">
            {hasLocalBackup && (
              <button
                type="button"
                onClick={this.handleEmergencyExport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F5C4D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B473B]"
              >
                <Download className="h-3.5 w-3.5" />
                Ekspor Cadangan
              </button>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D3D0C5] bg-white px-4 py-2.5 text-xs font-semibold text-[#14171A] hover:bg-[#F6F6F3]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Muat Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
