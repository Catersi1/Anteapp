/**
 * Pre-filled templates for common MCS-style jobs (Add New Work Order / Quick-Add).
 * Select template → auto-fills description and photos required note.
 */
export interface WorkOrderTemplate {
  id: string;
  label: string;
  /** Short hint for title (e.g. "Winterization - [Location]") */
  titleHint: string;
  /** Auto-filled description with scope and photo requirements */
  description: string;
  /** Reminder for required photos (shown in form) */
  photosNote: string;
}

export const WO_TEMPLATES: WorkOrderTemplate[] = [
  {
    id: "winterization",
    label: "Winterization",
    titleHint: "Winterization - [Location]",
    description: `Winterization service. Scope:
• Pipe wrap (exposed pipes, crawl space)
• Faucet covers (exterior spigots)
• Drain and shut off outdoor lines as needed
• Thermostat check / setback
• Document all items with before/after photos

Photos required: exterior faucets, pipe wrap, thermostat, any damage or deferred items.`,
    photosNote: "Before/after: faucets, pipe wrap, thermostat, any damage.",
  },
  {
    id: "grounds",
    label: "Grounds Maintenance",
    titleHint: "Grounds - [Location]",
    description: `Grounds maintenance. Scope:
• Lawn cut (mow, trim, edge)
• Debris removal (branches, litter, leaves)
• Snow removal (if applicable): plow/salt per site specs
• Report any hazards or irrigation issues

Photos required: overall property, before/after mow or debris, any damage or hazards.`,
    photosNote: "Before/after: property, mow/debris/snow, hazards.",
  },
  {
    id: "tenant-turn",
    label: "Tenant Turn",
    titleHint: "Tenant Turn - [Location]",
    description: `Tenant turn. Scope:
• Clean (unit interior: floors, kitchen, bath, windows)
• Paint touch-up (walls, trim as needed)
• Inspection checklist: HVAC filter, smoke/carbon monoxide, locks, appliances, plumbing
• Key turnover and lock rekey if required

Photos required: each room before/after, inspection checklist items, any damage or repairs needed.`,
    photosNote: "Before/after each room; inspection checklist; damage/repairs.",
  },
  {
    id: "preservation",
    label: "Preservation",
    titleHint: "Preservation - [Location]",
    description: `Preservation / secure property. Scope:
• Secure property (doors, windows, gates)
• Board-up (open entry points per spec)
• Initial photos of exterior and all entry points
• Lockbox or key placement as directed

Photos required: full exterior, each entry point before/after board-up, lockbox location.`,
    photosNote: "Exterior, all entry points before/after board-up, lockbox.",
  },
];

export function getTemplateById(id: string): WorkOrderTemplate | undefined {
  return WO_TEMPLATES.find((t) => t.id === id);
}
