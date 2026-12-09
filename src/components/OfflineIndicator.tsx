/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC<{ language?: 'en' | 'pt-BR' }> = ({ language = 'en' }) => {
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-slate-900 border border-slate-700 px-3.5 py-2 text-xs font-medium text-white shadow-xl">
      <span className="h-2 w-2 rounded-full bg-amber-400" />
      <span>{tr("Offline Mode — All ASHRAE & Darcy-Weisbach calculations are operating offline.", "Modo offline — todos os cálculos ASHRAE e Darcy-Weisbach funcionam sem internet.")}</span>
    </div>
  );
};
