import GearImportLoadResult from './GearImportLoadResult';

class GearImportLoadError extends Error {
  public constructor(public readonly result: GearImportLoadResult) {
    super(result);
  }
}

export default GearImportLoadError;
