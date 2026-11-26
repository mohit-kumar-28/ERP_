import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingState({ message = 'Loading workspace data...' }) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center">
      <Loader2 className="w-8 h-8 text-[#17365D] animate-spin mb-3" />
      <p className="text-xs sm:text-sm font-medium text-[#64748B]">{message}</p>
    </div>
  );
}
