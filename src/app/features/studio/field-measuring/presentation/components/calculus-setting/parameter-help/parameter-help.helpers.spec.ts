import { FieldMeasure } from '@features/studio/field-measuring/domain/types';
import { PARAMETER_HELP_KEY_BY_METHOD } from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help.constantes';
import {
  getParameterHelpImage,
  getParameterHelpTitleKey
} from '@features/studio/field-measuring/presentation/components/calculus-setting/parameter-help/parameter-help.helpers';

describe('parameter-help helpers', () => {
  const methods = Object.keys(PARAMETER_HELP_KEY_BY_METHOD) as FieldMeasure['calculationMethod'][];

  it('returns a distinct image for each of the 5 methods', () => {
    const images = methods.map((method) => getParameterHelpImage(method, 'fr'));
    expect(images).toHaveLength(5);
    expect(new Set(images).size).toBe(5);
  });

  it.each([
    ['papoto', 'img/parameter-help-papoto-fr.svg'],
    ['tangente-aiming', 'img/parameter-help-tangent-aiming-support-fr.svg'],
    ['tangente-aiming-exterior', 'img/parameter-help-tangent-aiming-exterior-fr.svg'],
    ['tangente-aiming-interior', 'img/parameter-help-tangent-aiming-interior-fr.svg'],
    ['pep', 'img/parameter-help-pep-fr.svg']
  ] as [FieldMeasure['calculationMethod'], string][])('returns the French diagram of %s for fr', (method, expected) => {
    expect(getParameterHelpImage(method, 'fr')).toBe(expected);
  });

  it('returns the English image for en and any other language', () => {
    expect(getParameterHelpImage('pep', 'en')).toBe('img/parameter-help-pep-en.svg');
    expect(getParameterHelpImage('pep', 'de')).toBe('img/parameter-help-pep-en.svg');
  });

  it.each([
    ['papoto', 'field-measuring.parameter-help.titles.papoto'],
    ['tangente-aiming', 'field-measuring.parameter-help.titles.tangent-aiming-support'],
    ['tangente-aiming-exterior', 'field-measuring.parameter-help.titles.tangent-aiming-exterior'],
    ['tangente-aiming-interior', 'field-measuring.parameter-help.titles.tangent-aiming-interior'],
    ['pep', 'field-measuring.parameter-help.titles.pep']
  ] as [FieldMeasure['calculationMethod'], string][])('returns the title i18n key of %s', (method, expected) => {
    expect(getParameterHelpTitleKey(method)).toBe(expected);
  });
});
