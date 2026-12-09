/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface EngineeringDocsModalProps {
  language?: 'en' | 'pt-BR';
  isOpen: boolean;
  onClose: () => void;
}

export const EngineeringDocsModal: React.FC<EngineeringDocsModalProps> = ({ language = 'en', isOpen, onClose }) => {
  const tr = (en: string, pt: string) => language === 'pt-BR' ? pt : en;
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col border border-slate-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white rounded-t-xl shrink-0">
          <div>
            <h2 className="text-base font-bold">{tr("EndyFlowCalc Engineering Standards & Formulations", "Normas e formulações de engenharia EndyFlowCalc")}</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              ASHRAE Fundamentals 2025/2026, SMACNA HVAC Standards, and Darcy-Weisbach Hydronic Reference
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white transition-colors"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-700 leading-relaxed">
          {/* Section 1 */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 pb-1 border-b border-slate-200">
              1. ASHRAE Equal Friction Method for HVAC Duct Sizing
            </h3>
            <p>
              In the equal friction method, ducts are sized to maintain a constant pressure drop per unit length (typically <strong>0.8 to 1.0 Pa/m</strong> or <strong>0.08 to 0.12 in.wg/100ft</strong> for comfort air conditioning).
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] space-y-1">
              <div><strong>{tr("Friction Gradient:", "Gradiente de perda de carga:")}</strong> ΔP_f / L = f · (1 / D) · (1/2 · ρ · V²) [Pa/m]</div>
              <div><strong>{tr("Reynolds Number:", "Número de Reynolds:")}</strong> Re = (V · D) / ν</div>
              <div><strong>{tr("Colebrook-White Implicit Equation:", "Equação implícita de Colebrook-White:")}</strong> 1/√f = -2 · log10( (ε / 3.7D) + 2.51 / (Re · √f) )</div>
              <div><strong>{tr("Swamee-Jain Explicit Approximation:", "Aproximação explícita de Swamee-Jain:")}</strong> f = 0.25 / [ log10( (ε / 3.7D) + 5.74 / Re^0.9 ) ]²</div>
            </div>
            <p className="text-slate-500">
              Galvanized steel absolute roughness ε is taken as 0.09 mm (0.0003 ft) according to ASHRAE Handbook Fundamentals.
            </p>
          </div>

          {/* Section 2 */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 pb-1 border-b border-slate-200">
              2. Rectangular Duct Circular Equivalent (Huebscher Equation)
            </h3>
            <p>
              To maintain the exact same volume flow rate and friction loss gradient when translating circular duct to rectangular duct, the ASHRAE Huebscher formula is applied:
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded font-mono text-[11px]">
              D_e = 1.30 · (a · b)^0.625 / (a + b)^0.25
            </div>
            <p className="text-slate-500">
              Where <em>a</em> and <em>b</em> are the rectangular inner sides. Aspect ratios (a/b) should be maintained below <strong>4:1</strong> (optimally 1.5:1 to 2.5:1) to prevent panel oil-canning and turbulent noise.
            </p>
          </div>

          {/* Section 3 */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 pb-1 border-b border-slate-200">
              3. Duct Fitting Minor Losses, VCDs, Fire Dampers &amp; Flexible Ducts
            </h3>
            <p>
              Minor pressure losses in fittings, dampers, transitions, and flexible ducts are calculated using ASHRAE local loss coefficients (C_o):
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] space-y-1">
              <div>ΔP_minor = C_o · P_v = C_o · (1/2 · ρ · V²) [Pa]</div>
              <div><strong>Opposed Blade VCD:</strong> 0° = 0.18, 15° = 0.52, 30° = 1.80, 45° = 6.40</div>
              <div><strong>Dynamic Fire Damper (Multiblade):</strong> C_o = 0.28</div>
              <div><strong>Curtain Fire Damper (Type A in airstream):</strong> C_o = 0.45</div>
              <div><strong>Curtain Fire Damper (Type B out of airstream):</strong> C_o = 0.12 (High aerodynamic efficiency)</div>
              <div><strong>Flexible Duct Sag Factor:</strong> 0% = 1.3x, 4% = 1.6x, 15% = 2.4x, 30% = 3.8x baseline straight drop</div>
            </div>
          </div>

          {/* Section 4 */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 pb-1 border-b border-slate-200">
              4. Darcy-Weisbach Equation for Water Piping (0°C to 100°C)
            </h3>
            <p>
              For all hydronic water installations, frictional pressure loss is calculated through the rigorous Darcy-Weisbach formulation:
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded font-mono text-[11px] space-y-1">
              <div><strong>{tr("Head Loss:", "Perda de carga:")}</strong> h_f = f · (L / D) · (V² / 2g) [meters of fluid]</div>
              <div><strong>{tr("Pressure Drop:", "Perda de pressão:")}</strong> ΔP = ρ(T) · g · h_f [Pa]</div>
              <div><strong>{tr("Minor Head Loss (Valves & Fittings):", "Perda localizada (válvulas e conexões):")}</strong> h_minor = K · (V² / 2g)</div>
            </div>
            <p>
              Water density ρ(T) from 0°C to 100°C is evaluated via Tanaka et al.:
            </p>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded font-mono text-[11px]">
              ρ(T) = 999.97495 · [ 1 - ((T - 3.983)² · (T + 301.797)) / (522528.9 · (T + 69.349)) ]
            </div>
            <p>
              Dynamic viscosity μ(T) is calculated using the Vogel-Fulcher-Tammann equation for water.
            </p>
          </div>

          {/* Section 5 */}
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900 pb-1 border-b border-slate-200">
              5. Design Velocity Standards (Residential vs Commercial vs Industrial)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border border-slate-200 text-[11px]">
                <thead className="bg-slate-100 font-bold text-slate-800">
                  <tr>
                    <th className="p-2 border-b border-slate-200">{tr("Classification", "Classificação")}</th>
                    <th className="p-2 border-b border-slate-200">Max Duct Main (m/s / FPM)</th>
                    <th className="p-2 border-b border-slate-200">Max Duct Branch (m/s)</th>
                    <th className="p-2 border-b border-slate-200">Max Water Pipe (m/s / fps)</th>
                    <th className="p-2 border-b border-slate-200">{tr("Design Noise Level", "Nível de ruído de projeto")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-2 font-semibold">{tr("Residential", "Residencial")}</td>
                    <td className="p-2 font-mono">4.5 m/s (~900 FPM)</td>
                    <td className="p-2 font-mono">3.5 m/s (~700 FPM)</td>
                    <td className="p-2 font-mono">1.2 m/s (~4.0 fps)</td>
                    <td className="p-2">NC 25 - 30 (Ultra Quiet)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-semibold">{tr("Commercial", "Comercial")}</td>
                    <td className="p-2 font-mono">7.5 m/s (~1500 FPM)</td>
                    <td className="p-2 font-mono">5.5 m/s (~1100 FPM)</td>
                    <td className="p-2 font-mono">2.1 m/s (~7.0 fps)</td>
                    <td className="p-2">NC 35 - 40 (ASHRAE Comfort)</td>
                  </tr>
                  <tr>
                    <td className="p-2 font-semibold">{tr("Industrial", "Industrial")}</td>
                    <td className="p-2 font-mono">12.0 m/s (~2400 FPM)</td>
                    <td className="p-2 font-mono">9.0 m/s (~1800 FPM)</td>
                    <td className="p-2 font-mono">3.0 m/s (~10.0 fps)</td>
                    <td className="p-2">NC 45 - 55 (Process Plant)</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end rounded-b-xl shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded transition-colors"
          >
            Close Documentation
          </button>
        </div>
      </div>
    </div>
  );
};
