import React from 'react';
import { AlertTriangle, AlertCircle, Info, X } from 'lucide-react';
import Button from './Button';

export default function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message = 'Are you sure you want to proceed with this operation?',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger', // danger | warning | info
  loading = false,
}) {
  if (!isOpen) return null;

  const iconConfig = {
    danger: {
      icon: AlertCircle,
      bg: 'bg-red-50 text-[#DC2626]',
      btnVariant: 'danger',
    },
    warning: {
      icon: AlertTriangle,
      bg: 'bg-amber-50 text-[#F59E0B]',
      btnVariant: 'primary',
    },
    info: {
      icon: Info,
      bg: 'bg-blue-50 text-[#3B82F6]',
      btnVariant: 'primary',
    },
  };

  const currentConfig = iconConfig[variant] || iconConfig.danger;
  const IconComponent = currentConfig.icon;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div
        className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-xl shrink-0 ${currentConfig.bg}`}>
              <IconComponent className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#1E293B]">{title}</h3>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="text-[#94A3B8] hover:text-[#1E293B] p-1 rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2 text-sm text-[#64748B] leading-relaxed">{message}</p>
            </div>
          </div>
        </div>

        <div className="bg-[#F8FAFC] px-6 py-4 flex items-center justify-end gap-3 border-t border-[#E2E8F0]">
          <Button
            variant="secondary"
            size="md"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </Button>
          <Button
            variant={currentConfig.btnVariant}
            size="md"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Processing...' : confirmText}
          </Button>
        </div>
      </div>
    </div>
  );
}
