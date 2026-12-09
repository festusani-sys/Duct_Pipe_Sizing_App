/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { DuctSection, PipeSection, ProjectSettings, UnitSystem } from '../types/hvac';
import {
  Trash2,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Wind,
  Droplets,
  Layers,
  FileSpreadsheet,
  Undo2,
  Sparkles,
  ShieldAlert,
} from 'lucide-react';

interface ClearInputsTabProps {
  language?: 'en' | 'pt-BR';
  unitSystem: UnitSystem;
  ductSections: DuctSection[];
  setDuctSections: React.Dispatch<React.SetStateAction<DuctSection[]>>;
  pipeSections: PipeSection[];
  setPipeSections: React.Dispatch<React.SetStateAction<PipeSection[]>>;
  projectSettings: ProjectSettings;
  setProjectSettings: React.Dispatch<React.SetStateAction<ProjectSettings>>;
  onResetCalculators: () => void;
  onRestoreSampleData: () => void;
}

export const ClearInputsTab: React.FC<ClearInputsTabProps> = ({ language = 'en',
  unitSystem,
  ductSections,
  setDuctSections,
  pipeSections,
  setPipeSections,
  projectSettings,
  setProjectSettings,
  onResetCalculators,
  onRestoreSampleData,
}) => {
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  // Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    type: 'all' | 'duct' | 'pipe' | 'settings' | 'calculators' | 'restore';
    title: string;
    description: string;
  }>({
    isOpen: false,
    type: 'all',
    title: '',
    description: '',
  });

  // Snapshot for undo feature
  const [undoSnapshot, setUndoSnapshot] = useState<{
    ductSections: DuctSection[];
    pipeSections: PipeSection[];
    projectSettings: ProjectSettings;
  } | null>(null);

  const [notification, setNotification] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const saveUndoSnapshot = () => {
    setUndoSnapshot({
      ductSections: [...ductSections],
      pipeSections: [...pipeSections],
      projectSettings: { ...projectSettings },
    });
  };

  const handleUndo = () => {
    if (undoSnapshot) {
      setDuctSections(undoSnapshot.ductSections);
      setPipeSections(undoSnapshot.pipeSections);
      setProjectSettings(undoSnapshot.projectSettings);
      setUndoSnapshot(null);
      showToast('Action undone. Previous data restored successfully.');
    }
  };

  const executeClear = () => {
    saveUndoSnapshot();

    switch (confirmModal.type) {
      case 'all':
        setDuctSections([]);
        setPipeSections([]);
        onResetCalculators();
        setProjectSettings((prev) => ({
          ...prev,
          projectName: 'New HVAC & Hydronic Project',
          designerName: 'Lead Mechanical Engineer',
        }));
        showToast('All inputs cleared. System is now completely blank.');
        break;

      case 'duct':
        setDuctSections([]);
        showToast('All duct network sections have been cleared.');
        break;

      case 'pipe':
        setPipeSections([]);
        showToast('All hydronic pipe network sections have been cleared.');
        break;

      case 'calculators':
        onResetCalculators();
        showToast('Duct and Pipe sizing calculator inputs reset to clean defaults.');
        break;

      case 'settings':
        setProjectSettings({
          projectName: 'EndyFlow Central HVAC & Hydronic Plant',
          designerName: 'EndyFlow Engineering, Lead Mechanical Engineer, PE',
          installationType: 'commercial',
          unitSystem: 'SI',
          targetDuctFrictionPaM: 0.82,
          maxDuctVelocityMs: 7.5,
          maxPipeVelocityMs: 2.1,
          waterTempC: 6.0,
          fanEfficiencyPct: 65,
          pumpEfficiencyPct: 70,
          currencySymbol: '$',
          ductSteelCostPerKg: 4.80,
          ductInsulationCostPerM2: 14.50,
          ductLaborCostPerM2: 18.00,
          pipeCostPerM: {},
          pipeLaborCostPerM: 22.00,
        });
        showToast('BOQ pricing and project parameters reset to standard defaults.');
        break;

      case 'restore':
        onRestoreSampleData();
        showToast('Sample engineering project datasets restored.');
        break;
    }

    setConfirmModal({ isOpen: false, type: 'all', title: '', description: '' });
  };

  // Calculations for summary cards
  const totalDuctLength = ductSections.reduce((acc, s) => acc + s.lengthM, 0);
  const totalDuctDrop = ductSections.reduce((acc, s) => acc + s.totalPressureDropPa, 0);
  const totalPipeLength = pipeSections.reduce((acc, s) => acc + s.lengthM, 0);
  const totalPipeHeadLoss = pipeSections.reduce((acc, s) => acc + s.totalHeadLossM, 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notification Banner with Undo */}
      {notification && (
        <div className="p-3.5 bg-slate-900 text-white rounded-xl shadow-lg border border-slate-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{notification}</span>
          </div>
          {undoSnapshot && (
            <button
              type="button"
              onClick={handleUndo}
              className="px-2.5 py-1 text-xs font-semibold bg-blue-600 hover:bg-blue-500 rounded-md transition-colors flex items-center gap-1 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>{tr("Undo", "Desfazer")}</span>
            </button>
          )}
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">{tr("Clear & Reset Inputs", "Limpar e redefinir dados")}</h1>
            <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-800 rounded-md uppercase tracking-wider">
              {tr("System Management", "Gerenciamento do sistema")}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl">
            {tr("Start a fresh project by wiping all inputs, clearing duct and piping networks, resetting sizing parameters, or restoring official sample engineering presets.", "Inicie um novo projeto limpando os dados, as redes de dutos e tubulações, redefinindo os parâmetros de dimensionamento ou restaurando os exemplos de engenharia.")}
          </p>
        </div>

        {/* Big 1-Click Clear Everything Button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              setConfirmModal({
                isOpen: true,
                type: 'all',
                title: 'Clear All Inputs & Start Blank Project?',
                description:
                  'This will remove all duct sections, all hydronic pipe sections, reset sizer values to blank, and clear custom project metadata. An undo option will be available.',
              })
            }
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-xl transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer active:scale-95"
          >
            <Trash2 className="w-4 h-4" />
            <span>{tr("Clear All Inputs (Full Wipe)", "Limpar todos os dados")}</span>
          </button>
        </div>
      </div>

      {/* Data Inventory Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Duct Network Card */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span className="font-semibold flex items-center gap-1.5 text-slate-700">
                <Wind className="w-4 h-4 text-sky-600" />
                {tr("Duct Network", "Rede de dutos")}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-sky-50 text-sky-700">
                {ductSections.length} {tr("Sections", "Trechos")}
              </span>
            </div>
            <div className="mt-2 space-y-1 text-xs text-slate-600">
              <div>
                {tr("Total Length:", "Comprimento total:")} <strong className="text-slate-900">{totalDuctLength.toFixed(1)} m</strong>
              </div>
              <div>
                {tr("Total Friction Loss:", "Perda de carga total:")}{' '}
                <strong className="text-slate-900">{totalDuctDrop.toFixed(0)} Pa</strong>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              disabled={ductSections.length === 0}
              onClick={() =>
                setConfirmModal({
                  isOpen: true,
                  type: 'duct',
                  title: 'Clear Duct Network Sections?',
                  description: `Are you sure you want to delete all ${ductSections.length} duct sections from the network?`,
                })
              }
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{tr("Clear Duct Runs", "Limpar trechos de dutos")}</span>
            </button>
          </div>
        </div>

        {/* Hydronic Pipe Network Card */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span className="font-semibold flex items-center gap-1.5 text-slate-700">
                <Droplets className="w-4 h-4 text-blue-600" />
                {tr("Hydronic Piping", "Tubulações hidráulicas")}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700">
                {pipeSections.length} {tr("Sections", "Trechos")}
              </span>
            </div>
            <div className="mt-2 space-y-1 text-xs text-slate-600">
              <div>
                {tr("Total Length:", "Comprimento total:")} <strong className="text-slate-900">{totalPipeLength.toFixed(1)} m</strong>
              </div>
              <div>
                {tr("Total Head Loss:", "Perda de carga total:")}{' '}
                <strong className="text-slate-900">{totalPipeHeadLoss.toFixed(2)} m H₂O</strong>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              disabled={pipeSections.length === 0}
              onClick={() =>
                setConfirmModal({
                  isOpen: true,
                  type: 'pipe',
                  title: 'Clear Hydronic Piping Sections?',
                  description: `Are you sure you want to delete all ${pipeSections.length} hydronic pipe runs from the network?`,
                })
              }
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{tr("Clear Pipe Runs", "Limpar trechos de tubulação")}</span>
            </button>
          </div>
        </div>

        {/* Sizing Calculators Card */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span className="font-semibold flex items-center gap-1.5 text-slate-700">
                <Layers className="w-4 h-4 text-emerald-600" />
                {tr("Sizing Calculators", "Calculadoras de dimensionamento")}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700">
                {tr("Active", "Ativo")}
              </span>
            </div>
            <div className="mt-2 space-y-1 text-xs text-slate-600">
              <div>{tr("Flow rates, dimensions, locks & fitting selections", "Vazões, dimensões, bloqueios e conexões selecionadas")}</div>
              <div className="text-[11px] text-slate-400">{tr("Restores to initial blank/default inputs", "Restaura os valores iniciais")}</div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setConfirmModal({
                  isOpen: true,
                  type: 'calculators',
                  title: 'Reset Sizing Calculator Inputs?',
                  description:
                    'This resets the Duct Sizer and Hydronic Sizer input fields, lock constraints, and fitting selections back to standard initial values.',
                })
              }
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr("Reset Calculators", "Redefinir calculadoras")}</span>
            </button>
          </div>
        </div>

        {/* Project & BOQ Settings Card */}
        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
              <span className="font-semibold flex items-center gap-1.5 text-slate-700">
                <FileSpreadsheet className="w-4 h-4 text-purple-600" />
                {tr("Project & BOQ", "Projeto e quantitativos")}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-50 text-purple-700 truncate max-w-[100px]">
                {projectSettings.projectName}
              </span>
            </div>
            <div className="mt-2 space-y-1 text-xs text-slate-600">
              <div>{tr("Designer:", "Projetista:")} <span className="font-medium text-slate-800">{projectSettings.designerName.split(',')[0]}</span></div>
              <div>{tr("Steel Cost:", "Custo do aço:")} <span className="font-medium text-slate-800">${projectSettings.ductSteelCostPerKg}/kg</span></div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                setConfirmModal({
                  isOpen: true,
                  type: 'settings',
                  title: 'Reset Project & BOQ Parameters?',
                  description:
                    'This restores default material unit prices (galvanized steel, insulation, labor) and standard project headings.',
                })
              }
              className="text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr("Reset Settings", "Redefinir configurações")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Action Control Panel */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">{tr("System Reset & Sample Data Presets", "Redefinição do sistema e dados de exemplo")}</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Option 1: Clean Slate */}
          <div className="p-4 bg-rose-50/50 border border-rose-200 rounded-xl space-y-2.5">
            <div className="flex items-center gap-2 text-rose-950 font-bold text-sm">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{tr("New Empty Project (Blank Slate)", "Novo projeto vazio")}</span>
            </div>
            <p className="text-xs text-rose-800 leading-relaxed">
              {tr("Wipes all networks and calculators so you can begin calculating a brand new HVAC duct or piping job from scratch.", "Limpa todas as redes e calculadoras para iniciar um novo projeto de dutos ou tubulações HVAC.")}
            </p>
            <button
              type="button"
              onClick={() =>
                setConfirmModal({
                  isOpen: true,
                  type: 'all',
                  title: 'Clear All Inputs & Start Blank Project?',
                  description:
                    'All duct sections, hydronic piping sections, calculator inputs, and custom configurations will be cleared.',
                })
              }
              className="px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{tr("Clear Everything", "Limpar tudo")}</span>
            </button>
          </div>

          {/* Option 2: Restore Presets */}
          <div className="p-4 bg-blue-50/50 border border-blue-200 rounded-xl space-y-2.5">
            <div className="flex items-center gap-2 text-blue-950 font-bold text-sm">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{tr("Restore Engineering Presets", "Restaurar predefinições de engenharia")}</span>
            </div>
            <p className="text-xs text-blue-800 leading-relaxed">
              {tr("Loads the comprehensive commercial office duct distribution network and hospital chilled water circuit with accessories and full BOQ.", "Carrega a rede de distribuição de ar de um escritório comercial e o circuito hospitalar de água gelada, com acessórios e lista completa de quantitativos.")}
            </p>
            <button
              type="button"
              onClick={() =>
                setConfirmModal({
                  isOpen: true,
                  type: 'restore',
                  title: 'Restore Sample Engineering Data?',
                  description:
                    'This will replace current networks with the standard Commercial Office Duct Network and Hospital Chilled Water Piping Network.',
                })
              }
              className="px-3.5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr("Restore Sample Data", "Restaurar dados de exemplo")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  confirmModal.type === 'restore'
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
              >
                {confirmModal.type === 'restore' ? (
                  <Sparkles className="w-5 h-5" />
                ) : (
                  <AlertTriangle className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">{confirmModal.title}</h3>
                <span className="text-[11px] text-slate-500 font-medium">{tr("Safe confirmation step", "Etapa de confirmação de segurança")}</span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{confirmModal.description}</p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal({ ...confirmModal, isOpen: false })}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeClear}
                className={`px-4 py-2 text-xs font-bold text-white rounded-lg transition-all shadow-sm cursor-pointer ${
                  confirmModal.type === 'restore'
                    ? 'bg-blue-600 hover:bg-blue-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {confirmModal.type === 'restore' ? 'Yes, Restore Samples' : 'Yes, Clear Inputs'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
