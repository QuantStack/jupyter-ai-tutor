import { Template } from '@huggingface/jinja';
import { LabIcon } from '@jupyterlab/ui-components';

/**
 * The notebook cell types a tutor action can apply to.
 */
export const TUTOR_CELL_TYPES = ['code', 'markdown', 'raw'] as const;

/**
 * A notebook cell type a tutor action can apply to.
 */
export type TutorCellType = (typeof TUTOR_CELL_TYPES)[number];

/**
 * A tutor action, displayed as a button in the cell toolbar.
 */
export interface ITutorAction {
  /**
   * Unique identifier of the action, sent to the tutor in the `<action>` block.
   */
  id: string;
  /**
   * Human readable label of the action.
   */
  label: string;
  /**
   * Tooltip of the action button.
   */
  caption: string;
  /**
   * JupyterLab icon of the action button.
   */
  icon?: LabIcon;
  /**
   * Font Awesome classes of the action button icon (e.g. `fa fa-lightbulb`),
   * used only if `icon` is not set. The label is displayed instead of the icon
   * if none of them is set.
   */
  iconClass?: string;
  /**
   * The cell types the action applies to.
   */
  cellTypes: TutorCellType[];
  /**
   * The condition for the action button to be displayed on a cell, from the
   * `when` Jinja expression. It renders to `'1'` if the condition is met (see
   * `isActionAvailable()`). The button is always displayed if not set.
   */
  condition?: Template;
}

/**
 * A section of the system prompt, from a TUTOR.md section.
 */
export interface ITutorPromptSection {
  /**
   * The id of the action the section is specific to, from a `scenario` section.
   * The section is included for all the actions if not set (`common` section).
   */
  scenario?: string;
  /**
   * The section content. It is a Jinja template, rendered when an action is run.
   */
  template: string;
}

/**
 * The tutor configuration parsed from a TUTOR.md file.
 */
export interface ITutorConfig {
  /**
   * The sections of the system prompt, in the TUTOR.md order. The system prompt
   * of an action is made of the common sections and of the action section.
   */
  sections: ITutorPromptSection[];
  /**
   * The actions available.
   */
  actions: ITutorAction[];
}
