/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  BoqItem,
  DuctSection,
  PipeSection,
  ProjectSettings,
  ReportApprovalBlock,
  ReportOutputOptions,
} from '../types/hvac';

export const DEFAULT_APPROVAL_BLOCK: ReportApprovalBlock = {
  preparedBy: {
    name: '',
    title: '',
    date: '',
    status: '',
  },
  checkedBy: {
    name: '',
    title: '',
    date: '',
    status: '',
  },
  approvedBy: {
    name: '',
    title: '',
    date: '',
    status: '',
  },
};

export const DEFAULT_REPORT_OPTIONS: ReportOutputOptions = {
  reportTitle: 'JFlow Design Report',
  includeCoverHeader: true,
  includeMetadata: true,
  includeKpiSummary: true,
  includeDuctSchedule: true,
  includePipeSchedule: true,
  includeBoq: true,
  includeBoqPricing: true,
  includeApprovalBlock: true,
  includeEngineeringNotes: true,
  customNotes:
    'All ductwork sizing computed via ASHRAE Equal Friction algorithm. Hydronic sizing based on Darcy-Weisbach & Colebrook-White formulations for closed-loop circulation (0°C - 100°C). Sheet metal gauge selection conforms to SMACNA HVAC Duct Construction Standards.',
  clientName: 'Apex Commercial Developments & Facilities',
  projectNumber: 'EFC-2026-HVAC-01',
  revision: 'Rev 01 (Issued for Construction)',
  location: 'Tower 4, Metro Innovation District',
};

export function generateBoqItems(
  ductSections: DuctSection[],
  pipeSections: PipeSection[],
  settings: ProjectSettings
): BoqItem[] {
  const items: BoqItem[] = [];
  let itemCounter = 1;

  // 1. DUCTWORK (Group by shape, dimensions, and gauge)
  const ductGroups = new Map<
    string,
    { desc: string; spec: string; lengthM: number; weightKg: number; surfaceM2: number }
  >();
  for (const sec of ductSections) {
    const isRound = sec.shape === 'round';
    const key = isRound
      ? `round-${sec.diameterMm}-${sec.sheetGaugeGa}`
      : `rect-${sec.widthMm}x${sec.heightMm}-${sec.sheetGaugeGa}`;

    const desc = isRound
      ? `Round Galvanized Steel Ductwork Ø${sec.diameterMm} mm`
      : `Rectangular Galvanized Steel Ductwork ${sec.widthMm} x ${sec.heightMm} mm`;

    const spec = `SMACNA ${sec.sheetGaugeGa} Ga (${sec.sheetThicknessMm} mm), ASTM A653 Lock-Forming Quality`;

    const existing = ductGroups.get(key) || { desc, spec, lengthM: 0, weightKg: 0, surfaceM2: 0 };
    existing.lengthM += sec.lengthM;
    existing.weightKg += sec.sheetWeightKg;
    existing.surfaceM2 += sec.surfaceAreaM2;
    ductGroups.set(key, existing);
  }

  ductGroups.forEach((val) => {
    const totalCost = val.weightKg * settings.ductSteelCostPerKg;
    items.push({
      id: `boq-duct-${itemCounter}`,
      category: 'Ductwork',
      itemCode: `DCT-${String(itemCounter++).padStart(3, '0')}`,
      description: val.desc,
      specification: `${val.spec} · Total Surface: ${val.surfaceM2.toFixed(1)} m²`,
      quantity: Number(val.lengthM.toFixed(1)),
      unit: 'm',
      unitWeightKg: Number((val.weightKg / val.lengthM).toFixed(2)),
      totalWeightKg: Math.round(val.weightKg),
      unitRate: Number((totalCost / val.lengthM).toFixed(2)),
      totalCost: Math.round(totalCost),
    });
  });

  // 2. DUCT FITTINGS & DAMPERS (Elbows, VCDs, Fire Dampers, Custom Accessories)
  const fittingGroups = new Map<string, { desc: string; spec: string; qty: number; unitCost: number }>();
  for (const sec of ductSections) {
    for (const fit of sec.fittings) {
      const isDirectPa = fit.lossMethod === 'direct_pressure_drop' || (fit.directPressureDropPa !== undefined && fit.directPressureDropPa > 0);
      const key = isDirectPa ? `custom-${fit.name}-${fit.directPressureDropPa}` : `${fit.type}`;
      const desc = fit.name;
      let spec = isDirectPa
        ? `Direct Equipment ΔP = ${fit.directPressureDropPa} Pa (Equiv ASHRAE Co = ${fit.calculatedLossCo.toFixed(2)})`
        : `ASHRAE Co = ${fit.calculatedLossCo.toFixed(2)}`;

      if (fit.type.startsWith('vcd')) {
        spec += ` · Blade Position: ${fit.damperAngleDeg ?? 0}°`;
      } else if (fit.type === 'flex_duct_run') {
        spec += ` · Sag Compression: ${fit.flexCompressionPct ?? 15}% · Length: ${fit.flexLengthM ?? 3}m`;
      }

      let cost = 35;
      if (isDirectPa) cost = 95;
      else if (fit.type.startsWith('fire_damper')) cost = 120;
      else if (fit.type.startsWith('vcd')) cost = 85;
      else if (fit.type.includes('silencer')) cost = 220;
      else if (fit.type.includes('flex')) cost = 22;
      else if (fit.type.includes('louvre')) cost = 160;
      else if (fit.type.startsWith('filter')) cost = 75;
      else if (fit.type.startsWith('coil') || fit.type.startsWith('heater')) cost = 350;
      else if (fit.type.startsWith('diffuser')) cost = 65;
      else if (fit.type.includes('vav') || fit.type.includes('cav')) cost = 195;

      const existing = fittingGroups.get(key) || { desc, spec, qty: 0, unitCost: cost };
      existing.qty += fit.quantity;
      fittingGroups.set(key, existing);
    }
  }

  fittingGroups.forEach((val) => {
    items.push({
      id: `boq-dfit-${itemCounter}`,
      category: 'Duct Fittings',
      itemCode: `DFIT-${String(itemCounter++).padStart(3, '0')}`,
      description: val.desc,
      specification: val.spec,
      quantity: val.qty,
      unit: 'ea',
      unitRate: val.unitCost,
      totalCost: val.qty * val.unitCost,
    });
  });

  // 3. PIPING (Group by nominal size and material)
  const pipeGroups = new Map<string, { desc: string; spec: string; lengthM: number; emptyWeightKg: number }>();
  for (const sec of pipeSections) {
    const key = `${sec.nominalSize}-${sec.material}`;
    const desc = `${sec.material.toUpperCase().replace(/_/g, ' ')} Pipe ${sec.nominalSize}`;
    const spec = `OD ${sec.outerDiameterMm} mm, Wall Thk ${sec.wallThicknessMm} mm, Darcy-Weisbach standard`;

    const existing = pipeGroups.get(key) || { desc, spec, lengthM: 0, emptyWeightKg: 0 };
    existing.lengthM += sec.lengthM;
    existing.emptyWeightKg += sec.pipeWeightEmptyKg;
    pipeGroups.set(key, existing);
  }

  pipeGroups.forEach((val) => {
    const unitRate = 28; // Default generic pipe rate per meter
    const totalCost = val.lengthM * unitRate;
    items.push({
      id: `boq-pipe-${itemCounter}`,
      category: 'Piping',
      itemCode: `PIP-${String(itemCounter++).padStart(3, '0')}`,
      description: val.desc,
      specification: val.spec,
      quantity: Number(val.lengthM.toFixed(1)),
      unit: 'm',
      unitWeightKg: Number((val.emptyWeightKg / val.lengthM).toFixed(2)),
      totalWeightKg: Math.round(val.emptyWeightKg),
      unitRate,
      totalCost: Math.round(totalCost),
    });
  });

  // 4. PIPE VALVES & FITTINGS
  const pipeFitGroups = new Map<string, { desc: string; spec: string; qty: number; unitCost: number }>();
  for (const sec of pipeSections) {
    for (const fit of sec.fittings) {
      const key = `${fit.type}-${fit.name}-${sec.nominalSize}`;
      const desc = `${fit.name} (${sec.nominalSize})`;
      let spec = `Minor Loss K = ${fit.calculatedK.toFixed(2)}`;
      if (fit.lossMethod === 'direct_loss' && fit.directLossValue) {
        spec = `Direct ΔP = ${fit.directLossValue} ${fit.inputLossUnit || 'kPa'} (Equiv K=${fit.calculatedK.toFixed(2)})`;
      } else if (fit.customK) {
        spec = `User K-factor = ${fit.customK.toFixed(2)}`;
      }

      let cost = 30;
      if (fit.type === 'custom_user_fitting') cost = 45;
      else if (fit.type.includes('balancing')) cost = 110;
      else if (fit.type.includes('butterfly')) cost = 85;
      else if (fit.type.includes('strainer')) cost = 65;
      else if (fit.type.includes('globe')) cost = 68;
      else if (fit.type.includes('gate')) cost = 45;
      else if (fit.type.includes('ball')) cost = 32;

      const existing = pipeFitGroups.get(key) || { desc, spec, qty: 0, unitCost: cost };
      existing.qty += fit.quantity;
      pipeFitGroups.set(key, existing);
    }
  }

  pipeFitGroups.forEach((val) => {
    items.push({
      id: `boq-pfit-${itemCounter}`,
      category: 'Pipe Fittings & Valves',
      itemCode: `PVLV-${String(itemCounter++).padStart(3, '0')}`,
      description: val.desc,
      specification: val.spec,
      quantity: val.qty,
      unit: 'ea',
      unitRate: val.unitCost,
      totalCost: val.qty * val.unitCost,
    });
  });

  // 5. INSULATION & ACCESSORIES
  const totalDuctInsulationM2 = ductSections.reduce((acc, s) => acc + s.insulationAreaM2, 0);
  if (totalDuctInsulationM2 > 0) {
    items.push({
      id: `boq-ins-duct`,
      category: 'Insulation & Accessories',
      itemCode: `INS-001`,
      description: 'Thermal & Acoustic Duct Insulation (External Aluminum Foil Faced)',
      specification: '25mm Class 0 / Class 1 Flexible Elastomeric or Mineral Wool Board',
      quantity: Math.round(totalDuctInsulationM2),
      unit: 'm²',
      unitRate: settings.ductInsulationCostPerM2,
      totalCost: Math.round(totalDuctInsulationM2 * settings.ductInsulationCostPerM2),
    });
  }

  const totalPipeInsulationM2 = pipeSections.reduce((acc, s) => acc + s.insulationAreaM2, 0);
  if (totalPipeInsulationM2 > 0) {
    items.push({
      id: `boq-ins-pipe`,
      category: 'Insulation & Accessories',
      itemCode: `INS-002`,
      description: 'Pre-formed Closed Cell Nitrile Pipe Insulation Section',
      specification: '25mm Wall Thickness with UV resistant vapor barrier',
      quantity: Math.round(totalPipeInsulationM2),
      unit: 'm²',
      unitRate: 18.0,
      totalCost: Math.round(totalPipeInsulationM2 * 18.0),
    });
  }

  return items;
}

export function exportBoqToCsv(
  items: BoqItem[],
  projectName: string,
  includePricing: boolean = true
): void {
  const headers = includePricing
    ? [
        'Item Code',
        'Category',
        'Description',
        'Specification',
        'Quantity',
        'Unit',
        'Unit Weight (kg)',
        'Total Weight (kg)',
        'Unit Rate',
        'Total Cost',
      ]
    : [
        'Item Code',
        'Category',
        'Description',
        'Specification',
        'Quantity',
        'Unit',
        'Unit Weight (kg)',
        'Total Weight (kg)',
      ];

  const rows = items.map((i) => {
    const base = [
      `"${i.itemCode}"`,
      `"${i.category}"`,
      `"${i.description.replace(/"/g, '""')}"`,
      `"${i.specification.replace(/"/g, '""')}"`,
      i.quantity,
      `"${i.unit}"`,
      i.unitWeightKg ?? '',
      i.totalWeightKg ?? '',
    ];
    if (includePricing) {
      base.push(i.unitRate, i.totalCost);
    }
    return base;
  });

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  const suffix = includePricing ? 'priced_boq' : 'unpriced_takeoff';
  link.setAttribute(
    'download',
    `${(projectName || 'endyflow').toLowerCase().replace(/\s+/g, '_')}_${suffix}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportSchedulesToCsv(
  ductSections: DuctSection[],
  pipeSections: PipeSection[],
  projectName: string
): void {
  const lines: string[] = [];

  // Ductwork Schedule Section
  lines.push('--- HVAC DUCTWORK SIZING SCHEDULE (ASHRAE EQUAL FRICTION) ---');
  lines.push('Item,Section Name,Airflow (m³/h),Shape,Dimensions (mm),Equiv Dia (mm),Velocity (m/s),Unit Friction (Pa/m),Length (m),Straight ΔP (Pa),Fittings ΔP (Pa),Total ΔP (Pa),SMACNA Gauge,Weight (kg)');
  ductSections.forEach((s, idx) => {
    const dim = s.shape === 'round' ? `Dia ${s.diameterMm}` : `${s.widthMm} x ${s.heightMm}`;
    lines.push(
      [
        idx + 1,
        `"${s.name.replace(/"/g, '""')}"`,
        s.airflowM3h,
        s.shape,
        `"${dim}"`,
        s.equivalentDiameterMm,
        s.velocityMs.toFixed(2),
        s.unitFrictionRatePaM.toFixed(2),
        s.lengthM,
        s.straightPressureDropPa.toFixed(1),
        s.fittingsPressureDropPa.toFixed(1),
        s.totalPressureDropPa.toFixed(1),
        `${s.sheetGaugeGa} Ga`,
        Math.round(s.sheetWeightKg),
      ].join(',')
    );
  });

  lines.push('');
  lines.push('--- HYDRONIC PIPING SIZING SCHEDULE (DARCY-WEISBACH) ---');
  lines.push('Item,Section Name,Nominal Size,Flow Rate (m³/h),Inner Dia (mm),Velocity (m/s),Reynolds Re,Friction Factor,Length (m),Pipe Head Loss (m),Valves Head Loss (m),Total Head Loss (m),Water Temp (°C)');
  pipeSections.forEach((s, idx) => {
    lines.push(
      [
        idx + 1,
        `"${s.name.replace(/"/g, '""')}"`,
        `"${s.nominalSize}"`,
        s.flowRateM3h.toFixed(2),
        s.innerDiameterMm,
        s.velocityMs.toFixed(2),
        Math.round(s.reynoldsNumber),
        s.frictionFactor.toFixed(4),
        s.lengthM,
        s.straightHeadLossM.toFixed(2),
        s.fittingsHeadLossM.toFixed(2),
        s.totalHeadLossM.toFixed(2),
        s.waterTempC,
      ].join(',')
    );
  });

  const csvContent = lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `${(projectName || 'endyflow').toLowerCase().replace(/\s+/g, '_')}_engineering_schedules.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportReportToPdf(
  ductSections: DuctSection[],
  pipeSections: PipeSection[],
  settings: ProjectSettings,
  boqItems: BoqItem[]
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const currency = settings.currencySymbol || '$';
  const options = settings.reportOptions || DEFAULT_REPORT_OPTIONS;
  const approval = settings.approval || DEFAULT_APPROVAL_BLOCK;

  const totalCost = boqItems.reduce((acc, i) => acc + i.totalCost, 0);
  const totalDuctStaticPa = ductSections.reduce((acc, s) => acc + s.totalPressureDropPa, 0);
  const totalPipeHeadM = pipeSections.reduce((acc, s) => acc + s.totalHeadLossM, 0);
  const totalDuctWeightKg = ductSections.reduce((acc, s) => acc + s.sheetWeightKg, 0);

  // 1. TOP HEADER BANNER: Exactly "JFlow Design Report"
  const bannerHeight = 30;
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, 210, bannerHeight, 'F');

  // Accent line
  doc.setFillColor(37, 99, 235); // blue-600
  doc.rect(0, bannerHeight, 210, 1.5, 'F');

  // Title exactly "JFlow Design Report"
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('JFlow Design Report', 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225); // slate-300
  doc.text(
    'HVAC Ductwork & Hydronic Piping Sizing, Engineering Verification & Material Takeoff',
    14,
    20
  );
  doc.text(
    'Standards: ASHRAE Fundamentals · Darcy-Weisbach / Colebrook · SMACNA Construction',
    14,
    26
  );

  // Embed Company Logo if available
  if (settings.companyLogo) {
    try {
      // White container box for logo
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(165, 3.5, 31, 23, 1.5, 1.5, 'F');
      doc.addImage(settings.companyLogo, 'PNG', 166.5, 5, 28, 20, undefined, 'FAST');
    } catch {
      // Fallback text badge if image fails to render
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text('AUTHORIZED\nENGINEERING', 168, 12);
    }
  } else {
    // Elegant fallback stamp
    doc.setDrawColor(51, 65, 85);
    doc.setFillColor(30, 41, 59);
    doc.roundedRect(158, 5, 38, 20, 2, 2, 'FD');
    doc.setTextColor(147, 197, 253);
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.text('OFFICIAL DESIGN', 163, 13);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(203, 213, 225);
    doc.setFontSize(6.5);
    doc.text('MEP VERIFIED REPORT', 163, 19);
  }

  // 2. PROJECT METADATA & DESIGNER SECTION
  let currentY = 38;

  if (options.includeMetadata !== false) {
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('PROJECT METADATA & DESIGN PARAMETERS', 14, currentY);

    doc.setFillColor(248, 250, 252); // slate-50
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.roundedRect(14, currentY + 3, 182, 22, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);

    // Left Column
    doc.text('Project Name:', 18, currentY + 9);
    doc.text('Client / Owner:', 18, currentY + 14);
    doc.text('Lead Designer:', 18, currentY + 19);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(settings.projectName || 'Central HVAC Plant', 44, currentY + 9);
    doc.text(settings.clientName || options.clientName || 'Commercial Client', 44, currentY + 14);
    doc.text(
      approval.preparedBy.name || settings.designerName || 'Lead Mechanical Engineer, PE',
      44,
      currentY + 19
    );

    // Right Column
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text('Project / Job No:', 116, currentY + 9);
    doc.text('Revision / Status:', 116, currentY + 14);
    doc.text('Calculation Date:', 116, currentY + 19);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(settings.projectNumber || options.projectNumber || 'EFC-2026-001', 148, currentY + 9);
    doc.text(settings.revision || options.revision || 'Rev 01 (Issued for Construction)', 148, currentY + 14);
    doc.text(approval.preparedBy.date || new Date().toISOString().split('T')[0], 148, currentY + 19);

    currentY += 30;
  }

  // 3. EXECUTIVE KPI SUMMARY BOX
  if (options.includeKpiSummary !== false) {
    doc.setFillColor(241, 245, 249); // slate-100
    doc.setDrawColor(203, 213, 225); // slate-300
    doc.roundedRect(14, currentY, 182, 18, 1.5, 1.5, 'FD');

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text('TOTAL DUCT STATIC LOSS', 18, currentY + 6);
    doc.text('TOTAL HYDRONIC HEAD', 66, currentY + 6);
    doc.text('SHEET METAL WEIGHT', 114, currentY + 6);
    doc.text(options.includeBoq !== false ? 'TOTAL BOQ BUDGET' : 'TOTAL CONDUIT RUN', 156, currentY + 6);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(
      `${totalDuctStaticPa.toFixed(0)} Pa (${(totalDuctStaticPa * 0.00401865).toFixed(2)} in.wg)`,
      18,
      currentY + 13
    );
    doc.text(
      `${totalPipeHeadM.toFixed(2)} m (${(totalPipeHeadM * 3.28084).toFixed(1)} ft)`,
      66,
      currentY + 13
    );
    doc.text(`${Math.round(totalDuctWeightKg).toLocaleString()} kg`, 114, currentY + 13);

    if (options.includeBoq !== false) {
      doc.setTextColor(37, 99, 235); // blue-600
      doc.text(`${currency}${Math.round(totalCost).toLocaleString()}`, 156, currentY + 13);
    } else {
      const totalLen =
        ductSections.reduce((a, s) => a + s.lengthM, 0) +
        pipeSections.reduce((a, s) => a + s.lengthM, 0);
      doc.text(`${totalLen.toFixed(1)} m total`, 156, currentY + 13);
    }

    currentY += 24;
  }

  // 4. DUCTWORK SCHEDULE (OPTIONAL)
  if (options.includeDuctSchedule !== false && ductSections.length > 0) {
    if (currentY > 230) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('1. HVAC Ductwork Network Sizing Schedule (ASHRAE Equal Friction)', 14, currentY);

    const ductRows = ductSections.map((s, idx) => [
      `${idx + 1}. ${s.name}`,
      `${s.airflowM3h} m³/h`,
      s.shape === 'round' ? `Ø${s.diameterMm} mm` : `${s.widthMm} x ${s.heightMm} mm`,
      `${s.velocityMs.toFixed(2)} m/s`,
      `${s.unitFrictionRatePaM.toFixed(2)} Pa/m`,
      `${s.lengthM} m`,
      `${s.straightPressureDropPa.toFixed(1)} Pa`,
      `${s.fittingsPressureDropPa.toFixed(1)} Pa`,
      `${s.totalPressureDropPa.toFixed(1)} Pa`,
      `${s.sheetGaugeGa} Ga`,
    ]);

    autoTable(doc, {
      startY: currentY + 3,
      head: [
        [
          'Section Name',
          'Flow Rate',
          'Dimensions',
          'Velocity',
          'Unit Loss',
          'Length',
          'Straight ΔP',
          'Fittings ΔP',
          'Total ΔP',
          'SMACNA',
        ],
      ],
      body: ductRows,
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 7, halign: 'center' },
      bodyStyles: { fontSize: 7, textColor: [15, 23, 42] },
      columnStyles: {
        0: { cellWidth: 42 },
        3: { halign: 'right' },
        4: { halign: 'right' },
        6: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right', fontStyle: 'bold' },
        9: { halign: 'center' },
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;
  }

  // 5. HYDRONIC PIPING SCHEDULE (OPTIONAL)
  if (options.includePipeSchedule !== false && pipeSections.length > 0) {
    if (currentY > 230) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text('2. Hydronic Piping Sizing Schedule (Darcy-Weisbach Formulation)', 14, currentY);

    const pipeRows = pipeSections.map((s, idx) => [
      `${idx + 1}. ${s.name}`,
      s.nominalSize,
      `${s.flowRateM3h.toFixed(1)} m³/h`,
      `${s.velocityMs.toFixed(2)} m/s`,
      s.reynoldsNumber > 0 ? Math.round(s.reynoldsNumber).toLocaleString() : '-',
      s.frictionFactor.toFixed(4),
      `${s.lengthM} m`,
      `${s.straightHeadLossM.toFixed(2)} m`,
      `${s.fittingsHeadLossM.toFixed(2)} m`,
      `${s.totalHeadLossM.toFixed(2)} m`,
    ]);

    autoTable(doc, {
      startY: currentY + 3,
      head: [
        [
          'Section Name',
          'Pipe Size',
          'Flow Rate',
          'Velocity',
          'Reynolds Re',
          'Friction f',
          'Length',
          'Pipe Head',
          'Valves Head',
          'Total Head',
        ],
      ],
      body: pipeRows,
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 7, halign: 'center' },
      bodyStyles: { fontSize: 7, textColor: [15, 23, 42] },
      columnStyles: {
        0: { cellWidth: 44 },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        7: { halign: 'right' },
        8: { halign: 'right' },
        9: { halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 8;
  }

  // 6. BILL OF QUANTITIES (BOQ) (OPTIONAL: WITH OR WITHOUT PRICING)
  const isPriced = options.includeBoqPricing !== false;
  if (options.includeBoq !== false && boqItems.length > 0) {
    if (currentY > 210) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      isPriced
        ? '3. Consolidated Bill of Quantities (BOQ) & Commercial Material Schedule'
        : '3. Consolidated Bill of Quantities (BOQ) - Unpriced Material Takeoff',
      14,
      currentY
    );

    if (isPriced) {
      const boqRows = boqItems.map((b) => [
        b.itemCode,
        b.category,
        b.description,
        `${b.quantity} ${b.unit}`,
        b.totalWeightKg ? `${b.totalWeightKg} kg` : '-',
        `${currency}${b.unitRate.toFixed(2)}`,
        `${currency}${b.totalCost.toLocaleString()}`,
      ]);

      autoTable(doc, {
        startY: currentY + 3,
        head: [['Item Code', 'Category', 'Description & Specification', 'Qty', 'Weight', 'Unit Rate', 'Extended Total']],
        body: boqRows,
        theme: 'striped',
        headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7.5, halign: 'center' },
        bodyStyles: { fontSize: 7, textColor: [15, 23, 42] },
        columnStyles: {
          0: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 32 },
          2: { cellWidth: 68 },
          3: { cellWidth: 16, halign: 'right' },
          4: { cellWidth: 16, halign: 'right' },
          5: { cellWidth: 16, halign: 'right' },
          6: { cellWidth: 20, halign: 'right', fontStyle: 'bold' },
        },
        margin: { left: 14, right: 14 },
        foot: [
          [
            '',
            '',
            'TOTAL ESTIMATED PROJECT MATERIAL BUDGET',
            '',
            `${Math.round(totalDuctWeightKg)} kg`,
            '',
            `${currency}${Math.round(totalCost).toLocaleString()}`,
          ],
        ],
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 },
      });
    } else {
      // Unpriced Material Takeoff
      const boqRows = boqItems.map((b) => [
        b.itemCode,
        b.category,
        b.description,
        b.specification,
        `${b.quantity} ${b.unit}`,
        b.totalWeightKg ? `${b.totalWeightKg} kg` : '-',
      ]);

      autoTable(doc, {
        startY: currentY + 3,
        head: [['Item Code', 'Category', 'Description', 'Specification', 'Takeoff Qty', 'Total Weight']],
        body: boqRows,
        theme: 'striped',
        headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 7.5, halign: 'center' },
        bodyStyles: { fontSize: 7, textColor: [15, 23, 42] },
        columnStyles: {
          0: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
          1: { cellWidth: 32 },
          2: { cellWidth: 50 },
          3: { cellWidth: 46 },
          4: { cellWidth: 18, halign: 'right' },
          5: { cellWidth: 16, halign: 'right' },
        },
        margin: { left: 14, right: 14 },
        foot: [
          [
            '',
            '',
            'TOTAL MATERIAL SCHEDULE WEIGHT',
            `${boqItems.length} Takeoff Line Items`,
            '',
            `${Math.round(totalDuctWeightKg)} kg`,
          ],
        ],
        footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', fontSize: 8 },
      });
    }

    currentY = (doc as any).lastAutoTable.finalY + 8;
  }

  // 7. APPROVAL SECTION (EMULATES IMAGE 2)
  if (options.includeApprovalBlock !== false) {
    if (currentY > 230) {
      doc.addPage();
      currentY = 20;
    }

    // Navy Accent Bar + APPROVAL Header Strip (Image 2 style)
    doc.setFillColor(30, 41, 59); // navy bar
    doc.rect(14, currentY, 3, 7, 'F');
    doc.setFillColor(241, 245, 249); // light blue-gray strip
    doc.rect(17, currentY, 179, 7, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 58, 138); // dark navy
    doc.text('APPROVAL', 22, currentY + 5);

    currentY += 10;

    const colWidth = 59;
    const colGap = 2.5;
    const boxHeight = 24;

    const signatories = [
      { role: 'PREPARED BY', data: approval.preparedBy },
      { role: 'CHECKED BY', data: approval.checkedBy },
      { role: 'APPROVED BY', data: approval.approvedBy },
    ];

    signatories.forEach((s, i) => {
      const boxX = 14 + i * (colWidth + colGap);
      // Bordered rounded white box
      doc.setDrawColor(203, 213, 225); // slate-300
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(boxX, currentY, colWidth, boxHeight, 1.5, 1.5, 'FD');

      // Header: PREPARED BY, CHECKED BY, APPROVED BY
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(30, 58, 138); // blue-900
      doc.text(s.role, boxX + 4, currentY + 6);

      // Signature: dotted line
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(100, 116, 139);
      doc.text('Signature:', boxX + 4, currentY + 12);
      doc.text(
        s.data.status ? s.data.status : '................................................',
        boxX + 17,
        currentY + 12
      );

      // Name: line
      doc.text('Name:', boxX + 4, currentY + 17);
      if (s.data.name) {
        doc.setTextColor(15, 23, 42);
        doc.text(s.data.name, boxX + 13, currentY + 17);
        doc.setTextColor(100, 116, 139);
      } else {
        doc.text('_________________________________', boxX + 13, currentY + 17);
      }

      // Date: line
      doc.text('Date:', boxX + 4, currentY + 22);
      if (s.data.date) {
        doc.setTextColor(15, 23, 42);
        doc.text(s.data.date, boxX + 12, currentY + 22);
        doc.setTextColor(100, 116, 139);
      } else {
        doc.text('___________________', boxX + 12, currentY + 22);
      }
    });

    currentY += boxHeight + 8;
  }

  // 8. ENGINEERING NOTES & REMARKS
  if (options.includeEngineeringNotes !== false && options.customNotes) {
    if (currentY > 250) {
      doc.addPage();
      currentY = 20;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('ENGINEERING NOTES & SPECIFICATION COMPLIANCE:', 14, currentY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    const splitNotes = doc.splitTextToSize(options.customNotes, 182);
    doc.text(splitNotes, 14, currentY + 4);
  }

  // Footer page numbers & compliance line across all pages
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(14, 287, 196, 287);

    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `JFlow Design Report · ${settings.projectName || 'HVAC Design'} · Page ${i} of ${pageCount}`,
      14,
      291
    );
    doc.text(
      'Compliant with ASHRAE 2024/2025/2026 Fundamentals · SMACNA HVAC Standards',
      112,
      291
    );
  }

  doc.save(
    `${(settings.projectName || 'endyflowcalc').toLowerCase().replace(/\s+/g, '_')}_design_report.pdf`
  );
}
