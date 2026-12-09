import { parseTutorMd } from '../tutor-md';
import { fencedCodeBlock, isActionAvailable } from '../utils';

describe('fencedCodeBlock', () => {
  it('should use a three-backtick fence by default', () => {
    expect(fencedCodeBlock('x = 1', 'python')).toBe('```python\nx = 1\n```');
    expect(fencedCodeBlock('plain')).toBe('```\nplain\n```');
  });

  it('should use a fence longer than any backtick run in the content', () => {
    const markdown = '# Title\n\n```python\nx = 1\n```\n\nInline `code`';
    expect(fencedCodeBlock(markdown, 'markdown')).toBe(
      `\`\`\`\`markdown\n${markdown}\n\`\`\`\``
    );
    expect(fencedCodeBlock('`````')).toBe('``````\n`````\n``````');
  });
});

describe('isActionAvailable', () => {
  const action = (header: string) =>
    parseTutorMd(`---\ntype: scenario\nname: hint\n${header}\n---\n`)
      .actions[0];

  it('should apply to the action cell types', () => {
    expect(isActionAvailable(action(''), 'code', {})).toBe(true);
    expect(isActionAvailable(action(''), 'raw', {})).toBe(false);
    expect(isActionAvailable(action('cell-types: raw'), 'raw', {})).toBe(true);
  });

  it('should evaluate the when expression with the cell metadata', () => {
    const hint = action('when: "not cell.metadata.tutor_hidden"');
    expect(isActionAvailable(hint, 'code', {})).toBe(true);
    expect(isActionAvailable(hint, 'code', { tutor_hidden: true })).toBe(false);
  });

  it('should evaluate unquoted boolean and number when values', () => {
    const available = (value: string) =>
      isActionAvailable(action(`when: ${value}`), 'code', {});

    expect(available('false')).toBe(false);
    expect(available('False')).toBe(false);
    expect(available('0')).toBe(false);
    expect(available('true')).toBe(true);
    expect(available('True')).toBe(true);
    expect(available('1')).toBe(true);
  });

  it('should provide the action id', () => {
    const hint = action(
      'when: action not in (cell.metadata.tutor_disabled | default([]))'
    );
    expect(isActionAvailable(hint, 'code', {})).toBe(true);
    expect(
      isActionAvailable(hint, 'code', { tutor_disabled: ['explain', 'hint'] })
    ).toBe(false);
  });

  it('should only provide the cell metadata', () => {
    const hint = action('when: cell.cell_type is defined');
    expect(isActionAvailable(hint, 'code', {})).toBe(false);
  });

  it('should check the cell types before the when expression', () => {
    const hint = action('cell-types: code\nwhen: "true"');
    expect(isActionAvailable(hint, 'markdown', {})).toBe(false);
  });

  it('should not apply if the when expression fails', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(
      isActionAvailable(action('when: cell.metadata.foo()'), 'code', {})
    ).toBe(false);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
