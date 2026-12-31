import en from '../../../assets/i18n/en.json';
import fr from '../../../assets/i18n/fr.json';
import zhTW from '../../../assets/i18n/zh-TW.json';

interface Tree {
  [key: string]: string | Tree;
}

/** Flattens nested JSON into `a.b.c` → value. */
function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') {
      result[path] = value;
    } else {
      Object.assign(result, flatten(value, path));
    }
  }
  return result;
}

const FILES: Record<string, Record<string, string>> = {
  en: flatten(en),
  fr: flatten(fr),
  'zh-TW': flatten(zhTW),
};

const placeholders = (value: string) => (value.match(/{{\s*\w+\s*}}/g) ?? []).sort();

describe('translation files', () => {
  const reference = Object.keys(FILES['en']).sort();

  it.each(['fr', 'zh-TW'])('%s has exactly the same keys as en', (lang) => {
    expect(Object.keys(FILES[lang]).sort()).toEqual(reference);
  });

  it.each(Object.keys(FILES))('%s has no empty value', (lang) => {
    const empty = Object.entries(FILES[lang])
      .filter(([, value]) => value.trim() === '')
      .map(([key]) => key);
    expect(empty).toEqual([]);
  });

  it.each(['fr', 'zh-TW'])('%s keeps the interpolation placeholders of en', (lang) => {
    const mismatched = reference.filter(
      (key) => placeholders(FILES[lang][key]).join() !== placeholders(FILES['en'][key]).join(),
    );
    expect(mismatched).toEqual([]);
  });

  it('writes zh-TW with traditional characters', () => {
    const simplifiedOnly = /[这们个买单价总订动态设应请选项数]/;
    const offenders = Object.entries(FILES['zh-TW'])
      .filter(([, value]) => simplifiedOnly.test(value))
      .map(([key]) => key);
    expect(offenders).toEqual([]);
    expect(FILES['zh-TW']['common.itemOne']).toMatch(/[一-鿿]/);
  });
});
