/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Wind,
  Droplets,
  Network,
  FileSpreadsheet,
  RotateCcw,
} from 'lucide-react';
import { AppTab } from './Header';

interface MobileBottomNavProps {
  language?: 'en' | 'pt-BR';
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  language = 'en',
  activeTab,
  onSelectTab,
}) => {
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  const tabs = [
    {
      id: 'ductulator' as const,
      label: tr("Duct", "Dutos"),
      sublabel: 'ASHRAE',
      icon: Wind,
    },
    {
      id: 'pipesizer' as const,
      label: tr("Hydronic", "Hidráulica"),
      sublabel: 'Darcy-W',
      icon: Droplets,
    },
    {
      id: 'network' as const,
      label: tr("Network", "Rede"),
      sublabel: tr("Builder", "Montagem"),
      icon: Network,
    },
    {
      id: 'boq' as const,
      label: tr("Report", "Relatório"),
      sublabel: tr("Design/BOQ", "Projeto/quantitativos"),
      icon: FileSpreadsheet,
    },
    {
      id: 'clear' as const,
      label: tr("Clear", "Limpar"),
      sublabel: tr("Reset", "Redefinir"),
      icon: RotateCcw,
    },
  ];

  return (
    <nav
      aria-label="Mobile Navigation Bar"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 shadow-2xl px-1 pt-1 pb-safe"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom, 8px), 8px)' }}
    >
      <div className="grid grid-cols-5 items-center justify-around">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 rounded-lg transition-colors cursor-pointer relative ${
                isActive
                  ? 'text-blue-400 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div
                className={`p-1 rounded-md transition-all ${
                  isActive ? 'bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30' : ''
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-semibold mt-0.5 tracking-tight leading-none">
                {tab.label}
              </span>
              <span className="text-[8px] text-slate-400 opacity-80 scale-90 leading-none">
                {tab.sublabel}
              </span>
              {isActive && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-blue-500" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
