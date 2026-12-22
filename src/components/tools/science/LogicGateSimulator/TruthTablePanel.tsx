import React from 'react';
import { Check, X } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import type { ChallengeCheckResult, CircuitNode, LogicMode, TruthTableData } from './types';

interface TruthTablePanelProps {
  mode: LogicMode;
  truthTable: TruthTableData;
  challengeResult: ChallengeCheckResult | null;
  challengeInputs: CircuitNode[];
  challengeOutputs: CircuitNode[];
  onApplyInputs: (inputs: CircuitNode[], values: boolean[]) => void;
}

export const TruthTablePanel: React.FC<TruthTablePanelProps> = ({
  mode,
  truthTable,
  challengeResult,
  challengeInputs,
  challengeOutputs,
  onApplyInputs,
}) => {
  if (mode === 'challenges' && challengeResult) {
    return (
      <div className="shrink-0 w-full lg:w-[272px] flex flex-col min-h-0 rounded-2xl bg-surface-muted border-2 border-border overflow-hidden">
        <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-widest text-text/80">
            <FormattedMessage id="logicgates.table.title" defaultMessage="Truth Table" />
          </span>
          <span
            className={`px-2 py-0.5 rounded-lg text-[11px] font-black ${
              challengeResult.solved
                ? 'bg-success-bg text-success border border-success-border'
                : 'bg-surface text-text/70 border border-border'
            }`}
          >
            {challengeResult.passedRows}/{challengeResult.totalRows}
          </span>
        </div>

        <div className="flex-1 overflow-auto p-2">
          <table className="w-full text-center border-collapse text-xs font-bold">
            <thead>
              <tr className="text-[10px] font-black uppercase tracking-wider text-text/60">
                {challengeInputs.map((node) => (
                  <th key={node.id} className="pb-2 px-1">
                    {node.label}
                  </th>
                ))}
                {challengeOutputs.map((node) => (
                  <th key={`exp-${node.id}`} className="pb-2 px-1 text-primary">
                    <span className="block text-[9px] opacity-75">
                      <FormattedMessage id="logicgates.table.target" defaultMessage="Goal" />
                    </span>
                    {node.label}
                  </th>
                ))}
                {challengeOutputs.map((node) => (
                  <th key={`act-${node.id}`} className="pb-2 px-1">
                    <span className="block text-[9px] opacity-75">
                      <FormattedMessage id="logicgates.table.yours" defaultMessage="Yours" />
                    </span>
                    {node.label}
                  </th>
                ))}
                <th className="pb-2 px-1 w-7" aria-label="Status" />
              </tr>
            </thead>
            <tbody>
              {challengeResult.rowResults.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  onClick={() => onApplyInputs(challengeInputs, row.inputs)}
                  className={`cursor-pointer border-t border-border/60 transition-colors ${
                    row.isCurrent
                      ? 'bg-primary/15 text-text'
                      : 'hover:bg-surface/70 text-text/85'
                  }`}
                >
                  {row.inputs.map((val, idx) => (
                    <td key={`in-${idx}`} className="py-1.5 px-1">
                      <BitBadge value={val} />
                    </td>
                  ))}
                  {row.expected.map((val, idx) => (
                    <td key={`exp-${idx}`} className="py-1.5 px-1">
                      <BitBadge value={val} tone="target" />
                    </td>
                  ))}
                  {row.actual.map((val, idx) => (
                    <td key={`act-${idx}`} className="py-1.5 px-1">
                      <BitBadge value={val} />
                    </td>
                  ))}
                  <td className="py-1.5 px-1">
                    {row.matches && challengeResult.allOutputsWired && !challengeResult.hasFeedbackLoop ? (
                      <Check size={14} className="mx-auto text-success" strokeWidth={3} />
                    ) : (
                      <X size={14} className="mx-auto text-caution" strokeWidth={3} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="px-3 py-2 text-[10px] font-bold text-text/60 border-t border-border text-center">
          <FormattedMessage
            id="logicgates.table.click_row"
            defaultMessage="Click a row to test those inputs."
          />
        </p>
      </div>
    );
  }

  return (
    <div className="shrink-0 w-full lg:w-[252px] flex flex-col min-h-0 rounded-2xl bg-surface-muted border-2 border-border overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between gap-2">
        <span className="text-[11px] font-black uppercase tracking-widest text-text/80">
          <FormattedMessage id="logicgates.table.title" defaultMessage="Truth Table" />
        </span>
      </div>

      <div className="flex-1 overflow-auto p-2">
        {truthTable.tooManyInputs ? (
          <div className="p-4 text-center text-xs font-bold text-text/70">
            <FormattedMessage
              id="logicgates.table.too_many"
              defaultMessage="Use 4 or fewer inputs to view the truth table."
            />
          </div>
        ) : truthTable.rows.length === 0 ? (
          <div className="p-4 text-center text-xs font-bold text-text/70">
            <FormattedMessage
              id="logicgates.table.empty"
              defaultMessage="Add an input and an output to see the truth table."
            />
          </div>
        ) : (
          <table className="w-full text-center border-collapse text-xs font-bold">
            <thead>
              <tr className="text-[10px] font-black uppercase tracking-wider text-text/60">
                {truthTable.inputNodes.map((node) => (
                  <th key={node.id} className="pb-2 px-1">
                    {node.label}
                  </th>
                ))}
                <th className="w-2 pb-2" aria-hidden="true" />
                {truthTable.outputNodes.map((node) => (
                  <th key={node.id} className="pb-2 px-1 text-primary">
                    {node.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {truthTable.rows.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  onClick={() => onApplyInputs(truthTable.inputNodes, row.inputs)}
                  className={`cursor-pointer border-t border-border/60 transition-colors ${
                    row.isCurrent
                      ? 'bg-primary/15 text-text'
                      : 'hover:bg-surface/70 text-text/85'
                  }`}
                >
                  {row.inputs.map((val, idx) => (
                    <td key={`in-${idx}`} className="py-1.5 px-1">
                      <BitBadge value={val} />
                    </td>
                  ))}
                  <td className="border-l border-border/80" aria-hidden="true" />
                  {row.outputs.map((val, idx) => (
                    <td key={`out-${idx}`} className="py-1.5 px-1">
                      <BitBadge value={val} tone="output" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {truthTable.rows.length > 0 && (
        <p className="px-3 py-2 text-[10px] font-bold text-text/60 border-t border-border text-center">
          <FormattedMessage
            id="logicgates.table.click_row"
            defaultMessage="Click a row to test those inputs."
          />
        </p>
      )}
    </div>
  );
};

interface BitBadgeProps {
  value: boolean;
  tone?: 'input' | 'output' | 'target';
}

const BitBadge: React.FC<BitBadgeProps> = ({ value, tone = 'input' }) => {
  const colorClass = value
    ? tone === 'output'
      ? 'bg-warning-bg text-warning border-warning-border'
      : tone === 'target'
        ? 'bg-primary/15 text-primary border-primary/30'
        : 'bg-success-bg text-success border-success-border'
    : 'bg-surface text-text/55 border-border';

  return (
    <span
      className={`inline-flex items-center justify-center w-6 h-6 rounded-md border text-[11px] font-black ${colorClass}`}
    >
      {value ? '1' : '0'}
    </span>
  );
};
