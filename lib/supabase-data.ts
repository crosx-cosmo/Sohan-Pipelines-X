// Hardened backend catalog surface from Sohan-Pipelines-X.
// Model, read adapters, and display helpers have independent owners.
export type { DbService, DbServiceArea, LiveServiceArea } from './catalog/types';
export {
  getServiceIcon,
  getServiceCategory,
  getServiceFeatures,
} from './catalog/service-display';
export {
  fetchLiveServices,
  getCachedServices,
  fetchLiveServiceAreas,
  getCachedServiceAreas,
} from './catalog/services';
export {
  fetchLiveSpareParts,
  getCachedSpareParts,
  clearSparePartsCache,
  type DbSparePart,
} from './catalog/parts';
export {
  fetchLiveWorkshops,
  clearWorkshopsCache,
  getCachedWorkshops,
} from './catalog/workshops';
export type { DbWorkshopAddress } from './workshop-mapping';
