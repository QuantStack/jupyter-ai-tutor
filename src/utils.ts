import { ICellModel, ICodeCellModel } from '@jupyterlab/cells';
import * as nbformat from '@jupyterlab/nbformat';

import { ITutorAction } from './types';

export function isContinuous(numbers: number[]): boolean {
  if (numbers.length <= 1) {
    return true;
  }

  for (let i = 1; i < numbers.length; i++) {
    if (numbers[i] !== numbers[i - 1] + 1) {
      return false;
    }
  }

  return true;
}

/**
 * Type guard for code cell models.
 * @param model - The cell model
 */
export function isCodeCellModel(model: ICellModel): model is ICodeCellModel {
  return model.type === 'code';
}

/**
 * Whether an action applies to a cell: its `cell-types` include the cell type
 * and its `when` expression, if any, is met.
 *
 * The expression is evaluated with the action id (`action`) and the cell
 * metadata (`cell.metadata`). An expression failing to render is considered as
 * not met, with a console warning.
 * @param action - The tutor action
 * @param cellType - The cell type
 * @param metadata - The cell metadata
 * @returns Whether the action button should be displayed on the cell
 */
export function isActionAvailable(
  action: ITutorAction,
  cellType: string,
  metadata: nbformat.ICell['metadata']
): boolean {
  if (!action.cellTypes.some(type => type === cellType)) {
    return false;
  }
  if (!action.condition) {
    return true;
  }
  try {
    return (
      action.condition.render({ action: action.id, cell: { metadata } }) === '1'
    );
  } catch (err) {
    console.warn(
      `Failed to evaluate the 'when' expression of the '${action.id}' action:`,
      err
    );
    return false;
  }
}

/**
 * Wraps a content in a Markdown fenced code block.
 *
 * The fence is longer than any backtick run in the content, so that fenced
 * blocks embedded in the content (e.g. in a Markdown cell) do not close it.
 * @param content - The content to wrap
 * @param language - The language used for syntax highlighting, if any
 * @returns The fenced code block
 */
export function fencedCodeBlock(content: string, language = ''): string {
  const longestRun = Math.max(
    0,
    ...(content.match(/`+/g) ?? []).map(run => run.length)
  );
  const fence = '`'.repeat(Math.max(3, longestRun + 1));
  return `${fence}${language}\n${content}\n${fence}`;
}
