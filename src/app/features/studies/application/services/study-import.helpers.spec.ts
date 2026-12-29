import { isAppStudyFile, isRecord, isStsdFile, unwrapStudyFile } from './study-import.helpers';

describe('study-import helpers', () => {
  describe('isRecord', () => {
    it('should return true for plain objects', () => {
      expect(isRecord({})).toBe(true);
      expect(isRecord({ uuid: 'a' })).toBe(true);
    });

    it('should return false for null, primitives and arrays', () => {
      expect(isRecord(null)).toBe(false);
      expect(isRecord(undefined)).toBe(false);
      expect(isRecord(42)).toBe(false);
      expect(isRecord('section')).toBe(false);
      expect(isRecord([])).toBe(false);
    });
  });

  describe('isStsdFile', () => {
    it('should return true for .stsd files (case-insensitive)', () => {
      expect(isStsdFile('study.stsd')).toBe(true);
      expect(isStsdFile('study.STSD')).toBe(true);
    });

    it('should return false for other extensions', () => {
      expect(isStsdFile('study.clst')).toBe(false);
      expect(isStsdFile('study.csv')).toBe(false);
      expect(isStsdFile('study.stsd.json')).toBe(false);
    });
  });

  describe('isAppStudyFile', () => {
    it('should return true for .clst and .stsd files', () => {
      expect(isAppStudyFile('study.clst')).toBe(true);
      expect(isAppStudyFile('study.stsd')).toBe(true);
    });

    it('should return false for non-app study files', () => {
      expect(isAppStudyFile('study.csv')).toBe(false);
      expect(isAppStudyFile('study.json')).toBe(false);
    });
  });

  describe('unwrapStudyFile', () => {
    it('should return the study and the version of an envelope', () => {
      const study = { uuid: 'a' };

      expect(unwrapStudyFile({ format: 'stellar-study', version: 2, study })).toEqual({
        study,
        version: 2,
        isEnvelope: true
      });
    });

    it('should return a file without envelope whole, as a legacy study', () => {
      const file = { uuid: 'a', sections: [] };

      expect(unwrapStudyFile(file)).toEqual({ study: file, version: undefined, isEnvelope: false });
    });

    it('should not take an envelope without a study object for an envelope', () => {
      expect(unwrapStudyFile({ format: 'stellar-study', version: 2, study: [] })?.isEnvelope).toBe(false);
    });

    it('should return null when the JSON is not an object', () => {
      expect(unwrapStudyFile(null)).toBeNull();
      expect(unwrapStudyFile([{ uuid: 'a' }])).toBeNull();
      expect(unwrapStudyFile('study')).toBeNull();
    });
  });
});
