import { isAppStudyFile, isStsdFile, unwrapStudyFile } from './study-import.helpers';

describe('study-import helpers', () => {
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

    it('should reject an envelope without a study object', () => {
      expect(unwrapStudyFile({ format: 'stellar-study', version: 2, study: [] })).toBeNull();
      expect(unwrapStudyFile({ format: 'stellar-study', version: 2 })).toBeNull();
    });

    it.each([undefined, null, '2', 0, -1, 2.5, true])('should reject an envelope with the version %j', (version) => {
      expect(unwrapStudyFile({ format: 'stellar-study', version, study: { uuid: 'a' } })).toBeNull();
    });

    it('should return null when the JSON is not an object', () => {
      expect(unwrapStudyFile(null)).toBeNull();
      expect(unwrapStudyFile([{ uuid: 'a' }])).toBeNull();
      expect(unwrapStudyFile('study')).toBeNull();
    });
  });
});
