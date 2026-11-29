import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { AuthorityOption, AuthorityTypeOption, CpvDetail, CpvItem, SourceStatus, SupplierOption, SupplierStats, TechSpecsResult } from "../interfaces/reference.interfaces";

export const searchCpv = async (q: string, limit = 20): Promise<CpvItem[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.cpvSearch, { params: { q, limit } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "CPV search failed."));
  }
};

export const getCpvChildren = async (parent?: string | null): Promise<CpvItem[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.cpvTree, { params: parent ? { parent } : {} })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load CPV categories."));
  }
};

export const getCpv = async (code: string): Promise<CpvDetail> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.cpv(code))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "CPV code not found."));
  }
};

export const lookupCpvs = async (codes: string[]): Promise<CpvItem[]> => {
  if (!codes.length) return [];
  try {
    return (await axiosInstance.get(ApiRoutes.reference.cpvLookup, { params: { codes: codes.join(",") } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load CPV descriptions."));
  }
};

export const getAuthorityTypes = async (): Promise<AuthorityTypeOption[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.authorityTypes)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load authority types."));
  }
};

/** Returns every authority (no query/limit) — filtered client-side by the combobox. */
export const getAllAuthorities = async (): Promise<AuthorityOption[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.authorities)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load authorities."));
  }
};

/** Returns every supplier (no query/limit) — filtered client-side by the combobox. */
export const getAllSuppliers = async (): Promise<SupplierOption[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.suppliers)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load suppliers."));
  }
};

export const getSupplierStats = async (): Promise<SupplierStats[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.supplierStats)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load supplier statistics."));
  }
};

export const getSources =async (): Promise<SourceStatus[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.sources)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load sources."));
  }
};

export const getTechSpecs = async (cpv?: string): Promise<TechSpecsResult> => {
  try {
    return (await axiosInstance.get(ApiRoutes.reference.techSpecs, { params: cpv ? { cpv } : {} })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Technical specifications repository unavailable."));
  }
};
