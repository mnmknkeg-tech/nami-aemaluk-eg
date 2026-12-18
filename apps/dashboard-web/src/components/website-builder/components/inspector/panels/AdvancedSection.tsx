import React from 'react';
import { Maximize2, ChevronDown, ChevronUp, Code2 } from 'lucide-react';
import { useBuilder } from '../../../context/BuilderContext';
import { PaddingGrid } from '../controls';
import type { InspectorPanelProps } from './types';

type AdvancedSectionProps = Pick<
  InspectorPanelProps,
  | 'node'
  | 'parentSection'
  | 'sectionStyles'
  | 'expandedSections'
  | 'toggleAccordion'
  | 'handleStyleChange'
>;

export const AdvancedSection: React.FC<AdvancedSectionProps> = ({
  node,
  parentSection,
  sectionStyles,
  expandedSections,
  toggleAccordion,
  handleStyleChange,
}) => {
  const { setIsCodeWorkspaceOpen, setCodeActiveFile, editingMode } = useBuilder();
  const canEditCss = editingMode !== 'html_only';
  return (
    <div className="p-3">
      <button
        onClick={() => toggleAccordion('advanced')}
        className="w-full flex items-center justify-between text-xs font-bold text-slate-800 hover:text-blue-600 transition-colors py-1 cursor-pointer"
      >
        <div className="flex items-center gap-1.5">
          <Maximize2 className="w-3.5 h-3.5 text-blue-600" />
          <span>المظهر المتقدم</span>
        </div>
        {expandedSections.advanced ? (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>

      {expandedSections.advanced && (
        <div className="space-y-3 pt-2.5">
          {parentSection.id !== node.id && (
            <div>
              <h4 className="text-[10px] font-bold text-slate-700 mb-1">المسافات الداخلية للقسم</h4>
              <label className="text-[10px] font-bold text-slate-500 block mb-1">
                الحشو الداخلي للقسم (Padding Top/Bottom)
              </label>
              <PaddingGrid
                sides={['paddingTop', 'paddingBottom']}
                getStyle={(side) => sectionStyles[side]}
                getFallback={(side) => (side === 'paddingTop' ? '72px' : '80px')}
                onStyleChange={(side, value) => handleStyleChange(parentSection.id, side, value)}
                sideLabels={{
                  paddingTop: 'من الأعلى (Top)',
                  paddingBottom: 'من الأسفل (Bottom)',
                }}
                inputClassName="w-full bg-slate-50 border border-slate-200 rounded p-1.5 text-center font-mono text-xs"
              />
            </div>
          )}
          <button
            type="button"
            disabled={!canEditCss}
            aria-label="فتح بيئة الكود على ملف CSS لهذا العنصر"
            title={
              canEditCss
                ? 'فتح بيئة الكود — ملف CSS الخاص بهذا العنصر'
                : 'وضع HTML فقط لا يسمح بتحرير CSS'
            }
            onClick={() => {
              setCodeActiveFile('css');
              setIsCodeWorkspaceOpen(true);
            }}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Code2 className="w-3.5 h-3.5" />
            تحرير CSS المخصص
          </button>
        </div>
      )}
    </div>
  );
};
