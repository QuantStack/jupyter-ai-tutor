import { PathExt } from '@jupyterlab/coreutils';
import { Contents } from '@jupyterlab/services';
import { codeCheckIcon, infoIcon } from '@jupyterlab/ui-components';
import { Signal } from '@lumino/signaling';

import { parseTutorMd, TutorMdManager } from '../tutor-md';

const TUTOR_MD = `You are an AI tutor embedded in JupyterLab.

## Tone

- Be encouraging and patient.

---
type: scenario
name: "explain"
icon: infoIcon
tooltip: "Explain cell content"
---

## Action

- Ask guiding questions that lead the student toward the answer themselves.

---
type: scenario
name: "review"
icon: codeCheckIcon
tooltip: "Review the student answer"
---

## Action

- Evaluate the student's current code in \`<source>\`.

---
type: common
---

## Reminder

- Never write code.
`;

describe('parseTutorMd', () => {
  it('should parse the sections and the actions', () => {
    const config = parseTutorMd(TUTOR_MD);

    expect(config.sections.map(section => section.scenario)).toEqual([
      undefined,
      'explain',
      'review',
      undefined
    ]);
    const [preamble, explain, review, reminder] = config.sections;
    expect(preamble.template).toMatch(/^You are an AI tutor/);
    expect(preamble.template).toMatch(/## Tone\n\n- Be encouraging/);
    expect(preamble.template).not.toMatch(/type:/);
    expect(explain.template).toMatch(/^## Action\n\n- Ask guiding questions/);
    expect(review.template).toMatch(/Evaluate the student's current code/);
    expect(review.template).not.toMatch(/Ask guiding questions/);
    expect(reminder.template).toBe('## Reminder\n\n- Never write code.');

    expect(config.actions.map(action => action.id)).toEqual([
      'explain',
      'review'
    ]);
    const [explainAction, reviewAction] = config.actions;
    expect(explainAction.icon).toBe(infoIcon);
    expect(explainAction.caption).toBe('Explain cell content');
    expect(reviewAction.icon).toBe(codeCheckIcon);
  });

  it('should keep horizontal rules that are not section headers', () => {
    const config = parseTutorMd(
      'Common\n\n---\n\nStill common\n\n---\ntype: scenario\nname: hint\nlabel: Hint\n---\nGive a hint'
    );
    expect(config.sections).toEqual([
      { template: 'Common\n\n---\n\nStill common' },
      { scenario: 'hint', template: 'Give a hint' }
    ]);
    expect(config.actions).toHaveLength(1);
    expect(config.actions[0]).toMatchObject({
      id: 'hint',
      label: 'Hint',
      caption: 'Hint',
      icon: undefined
    });
  });

  it('should not consider a header without type as a scenario', () => {
    const config = parseTutorMd('---\nscenario: hint\n---\nGive a hint');
    expect(config.actions).toEqual([]);
    expect(config.sections).toEqual([
      { template: '---\nscenario: hint\n---\nGive a hint' }
    ]);
  });

  it('should ignore invalid sections', () => {
    const config = parseTutorMd(
      [
        'Common',
        '---\ntype: unknown\n---\nUnknown type',
        '---\ntype: scenario\nlabel: Hint\n---\nNo name',
        '---\ntype: scenario\nname: hint\n---\nGive a hint',
        '---\ntype: scenario\nname: hint\n---\nDuplicate',
        '---\ntype: common\n---\nFooter'
      ].join('\n')
    );
    expect(config.actions.map(action => action.id)).toEqual(['hint']);
    expect(config.sections).toEqual([
      { template: 'Common' },
      { scenario: 'hint', template: 'Give a hint' },
      { template: 'Footer' }
    ]);
  });

  it('should not add empty sections', () => {
    const config = parseTutorMd(
      '---\ntype: common\n---\n\n---\ntype: scenario\nname: hint\n---\n'
    );
    expect(config.sections).toEqual([]);
    expect(config.actions.map(action => action.id)).toEqual(['hint']);
  });

  it('should parse the cell types', () => {
    const cellTypes = (header: string): string[] =>
      parseTutorMd(`---\ntype: scenario\nname: hint\n${header}\n---\n`)
        .actions[0].cellTypes;

    expect(cellTypes('')).toEqual(['code', 'markdown']);
    expect(cellTypes('cell-types: [raw, code]')).toEqual(['raw', 'code']);
    expect(cellTypes('cell-types: markdown')).toEqual(['markdown']);
    expect(cellTypes('cell-types: [code, unknown, code]')).toEqual(['code']);
    expect(cellTypes('cell-types:')).toEqual(['code', 'markdown']);
    expect(cellTypes('cell-types: [unknown]')).toEqual([]);
    expect(cellTypes('cell-types: []')).toEqual([]);
  });

  it('should parse the when expression', () => {
    const condition = (header: string) =>
      parseTutorMd(`---\ntype: scenario\nname: hint\n${header}\n---\n`)
        .actions[0].condition;

    expect(condition('')).toBeUndefined();
    expect(condition('when: ""')).toBeUndefined();
    expect(condition('when: "cell.metadata.graded"')).toBeDefined();
    expect(condition('when: "cell.metadata.graded and"')).toBeUndefined();
  });

  it('should parse unquoted boolean and number when values', () => {
    const condition = (header: string) =>
      parseTutorMd(`---\ntype: scenario\nname: hint\n${header}\n---\n`)
        .actions[0].condition;

    expect(condition('when:')).toBeUndefined();
    for (const value of ['false', 'False', 'true', '0', '1', '0.5']) {
      expect(condition(`when: ${value}`)).toBeDefined();
    }

    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(condition('when: [a, b]')).toBeUndefined();
    expect(condition('when: .nan')).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('should parse Font Awesome icons', () => {
    const iconClass = (header: string): string | undefined =>
      parseTutorMd(`---\ntype: scenario\nname: hint\n${header}\n---\n`)
        .actions[0].iconClass;

    expect(iconClass('fa-icon: fa-lightbulb')).toBe('fa fa-lightbulb');
    expect(iconClass('fa-icon: far fa-question-circle')).toBe(
      'far fa-question-circle'
    );
    expect(iconClass('fa-icon: "fa-lightbulb my-class"')).toBeUndefined();
  });

  it('should prefer the JupyterLab icon over the Font Awesome one', () => {
    const [action] = parseTutorMd(
      '---\ntype: scenario\nname: hint\nicon: infoIcon\nfa-icon: fa-lightbulb\n---\n'
    ).actions;
    expect(action.icon).toBe(infoIcon);
    expect(action.iconClass).toBeUndefined();
  });

  it('should return no action without section headers', () => {
    const config = parseTutorMd('Only a system prompt');
    expect(config.sections).toEqual([{ template: 'Only a system prompt' }]);
    expect(config.actions).toEqual([]);
  });
});

/**
 * A minimal contents manager serving TUTOR.md files.
 */
class FakeContentsManager {
  /**
   * The TUTOR.md files, by path.
   */
  files = new Map<string, string>();
  /**
   * The number of files read.
   */
  reads = 0;
  fileChanged = new Signal<this, Contents.IChangedArgs>(this);

  driveName(): string {
    return '';
  }

  localPath(path: string): string {
    return path;
  }

  async get(
    path: string,
    options?: Contents.IFetchOptions
  ): Promise<Partial<Contents.IModel>> {
    if (options?.type === 'directory') {
      const content = [...this.files.keys()]
        .filter(file => PathExt.dirname(file) === path)
        .map(file => ({
          type: 'file',
          name: PathExt.basename(file),
          path: file
        }));
      return { path, content };
    }
    this.reads++;
    return { path, content: this.files.get(path) };
  }

  /**
   * Emits a file change for a TUTOR.md file.
   */
  emit(type: Contents.IChangedArgs['type'], path: string): void {
    this.fileChanged.emit({
      type,
      oldValue: type === 'delete' ? { path } : null,
      newValue: type === 'delete' ? null : { path }
    });
  }
}

/**
 * Returns a TUTOR.md content with a single action using the given icon.
 */
const tutorMdWithIcon = (icon: string): string =>
  `---\ntype: scenario\nname: hint\nicon: ${icon}\n---\nGive a hint`;

/**
 * Waits for the pending promises to be settled.
 */
const flush = (): Promise<void> => new Promise(resolve => setTimeout(resolve));

describe('TutorMdManager', () => {
  let contents: FakeContentsManager;
  let manager: TutorMdManager;
  let changes: number;

  beforeEach(() => {
    contents = new FakeContentsManager();
    contents.files.set('TUTOR.md', tutorMdWithIcon('infoIcon'));
    manager = new TutorMdManager({
      contentsManager: contents as unknown as Contents.IManager,
      discover: true
    });
    changes = 0;
    manager.changed.connect(() => changes++);
  });

  it('should load and cache the configuration', async () => {
    const config = await manager.get('course/nb.ipynb');
    expect(config.actions[0].icon).toBe(infoIcon);
    expect(manager.getCached('course/nb.ipynb')).toBe(config);
    await manager.get('course/nb.ipynb');
    expect(contents.reads).toBe(1);
    expect(changes).toBe(1);
  });

  it('should update the notebooks using a saved TUTOR.md', async () => {
    contents.files.set('other/TUTOR.md', tutorMdWithIcon('infoIcon'));
    await manager.get('course/nb.ipynb');
    const other = await manager.get('other/nb.ipynb');
    changes = 0;

    manager.updateTutorMd('TUTOR.md', tutorMdWithIcon('codeCheckIcon'));

    expect(manager.getCached('course/nb.ipynb')?.actions[0].icon).toBe(
      codeCheckIcon
    );
    expect((await manager.get('course/nb.ipynb')).actions[0].icon).toBe(
      codeCheckIcon
    );
    expect(manager.getCached('other/nb.ipynb')).toBe(other);
    expect(changes).toBe(1);
  });

  it('should not emit when a saved TUTOR.md is unchanged', async () => {
    const config = await manager.get('course/nb.ipynb');
    changes = 0;
    manager.updateTutorMd('TUTOR.md', tutorMdWithIcon('infoIcon') + '\n');
    expect(manager.getCached('course/nb.ipynb')).toBe(config);
    expect(changes).toBe(0);
  });

  it('should use a TUTOR.md created closer to the notebook', async () => {
    await manager.get('course/nb.ipynb');
    contents.files.set('course/TUTOR.md', tutorMdWithIcon('codeCheckIcon'));
    contents.emit('new', 'course/TUTOR.md');
    await flush();
    expect(manager.getCached('course/nb.ipynb')?.actions[0].icon).toBe(
      codeCheckIcon
    );
  });

  it('should fall back on the parent TUTOR.md when deleted', async () => {
    contents.files.set('course/TUTOR.md', tutorMdWithIcon('codeCheckIcon'));
    await manager.get('course/nb.ipynb');
    contents.files.delete('course/TUTOR.md');
    contents.emit('delete', 'course/TUTOR.md');
    await flush();
    expect(manager.getCached('course/nb.ipynb')?.actions[0].icon).toBe(
      infoIcon
    );
  });

  it('should only reload the notebooks using a TUTOR.md reported as saved', async () => {
    contents.files.set('other/TUTOR.md', tutorMdWithIcon('infoIcon'));
    await manager.get('course/nb.ipynb');
    await manager.get('other/nb.ipynb');
    contents.reads = 0;

    contents.files.set('other/TUTOR.md', tutorMdWithIcon('codeCheckIcon'));
    contents.emit('save', 'other/TUTOR.md');
    await flush();

    expect(contents.reads).toBe(1);
    expect(manager.getCached('other/nb.ipynb')?.actions[0].icon).toBe(
      codeCheckIcon
    );
  });

  it('should load the configuration again after forgetting it', async () => {
    await manager.get('course/nb.ipynb');
    manager.forget('course/nb.ipynb');
    expect(manager.getCached('course/nb.ipynb')).toBeUndefined();

    contents.files.set('TUTOR.md', tutorMdWithIcon('codeCheckIcon'));
    const config = await manager.get('course/nb.ipynb');
    expect(config.actions[0].icon).toBe(codeCheckIcon);
  });

  it('should not cache a configuration forgotten while loading', async () => {
    const pending = manager.get('course/nb.ipynb');
    manager.forget('course/nb.ipynb');
    await pending;
    expect(manager.getCached('course/nb.ipynb')).toBeUndefined();
  });
});
