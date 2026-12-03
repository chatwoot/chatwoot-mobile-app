import { getMentionValue, parseValue } from '../../mentions-input';
import { getTeamMentionId, toMentionMarkdown } from '../mentionMarkdown';

describe('toMentionMarkdown', () => {
  it('converts an agent mention', () => {
    expect(toMentionMarkdown('Hi @[John Doe](12) please check')).toBe(
      'Hi [@John Doe](mention://user/12/John%20Doe) please check',
    );
  });

  it('converts a team mention', () => {
    expect(toMentionMarkdown(`@[sales](${getTeamMentionId(4)}) take this`)).toBe(
      '[@sales](mention://team/4/sales) take this',
    );
  });

  it('converts agent and team mentions in one note', () => {
    expect(toMentionMarkdown('@[Ann](1) and @[support desk](team:7)')).toBe(
      '[@Ann](mention://user/1/Ann) and [@support desk](mention://team/7/support%20desk)',
    );
  });

  it('keeps accented, apostrophe and hyphenated names', () => {
    expect(toMentionMarkdown("@[Zoë](3) @[O'Neil](5) @[tier-2](team:9)")).toBe(
      "[@Zoë](mention://user/3/Zo%C3%AB) [@O'Neil](mention://user/5/O'Neil) [@tier-2](mention://team/9/tier-2)",
    );
  });

  it('leaves markdown links untouched', () => {
    const content = 'See [the guide](https://example.com/guide) first';
    expect(toMentionMarkdown(content)).toBe(content);
  });

  it('leaves mentions with an unknown id untouched', () => {
    const content = '@[Someone](abc)';
    expect(toMentionMarkdown(content)).toBe(content);
  });

  it('keeps a picked team name with brackets as one mention', () => {
    const value = `${getMentionValue('@', { id: getTeamMentionId(4), name: 'Support [EMEA]' })} hi`;

    const { plainText, parts } = parseValue(value, [{ trigger: '@' }]);
    expect(plainText).toBe('@Support [EMEA] hi');
    expect(parts[0].data).toMatchObject({ id: 'team:4', name: 'Support [EMEA]' });

    expect(toMentionMarkdown(value)).toBe(
      '[@Support \\[EMEA\\]](mention://team/4/Support%20%5BEMEA%5D) hi',
    );
  });

  it('escapes Markdown characters in the label', () => {
    expect(toMentionMarkdown('@[*vip* ~ops~ `x` a\\\\b](team:2)')).toBe(
      '[@\\*vip\\* \\~ops\\~ \\`x\\` a\\\\b](mention://team/2/*vip*%20~ops~%20%60x%60%20a%5Cb)',
    );
  });

  it('keeps underscores inside words', () => {
    expect(toMentionMarkdown('@[tier_2 _night_](team:3)')).toBe(
      '[@tier_2 \\_night\\_](mention://team/3/tier_2%20_night_)',
    );
  });
});
