import { apiClient } from "./client";
import { translateBackendError } from "@/lib/utils/errorTranslator";
import { filesService } from "./filesService";
import { formatBloodGroupDisplay } from "./citizenMappers";
import {
  MedicalRecord,
  HospitalDashboardMetrics,
  AddDiagnosisDto,
  AddOperationDto,
  AddChronicDiseaseDto,
  ToggleVisibilityDto,
} from "@/types/hospitals";

function normalizeMedicalRecord(rec: MedicalRecord): MedicalRecord {
  return {
    ...rec,
    bloodGroup: formatBloodGroupDisplay(rec.bloodGroup) || rec.bloodGroup,
    patientPhotoUrl: rec.patientPhotoUrl
      ? filesService.getFullUrl(rec.patientPhotoUrl)
      : undefined,
  };
}
export class ServiceUnavailableError extends Error {
  public readonly endpoint: string;

  constructor(endpoint: string) {
    super("هذه الخدمة غير متاحة حالياً.");
    this.name = "ServiceUnavailableError";
    this.endpoint = endpoint;
  }
}

export interface IHospitalService {
  getDashboardMetrics(): Promise<HospitalDashboardMetrics>;
  getMedicalRecords(search?: string): Promise<MedicalRecord[]>;
  getMedicalRecordByNationalNumber(nid: string): Promise<MedicalRecord | null>;
  addDiagnosis(dto: AddDiagnosisDto): Promise<MedicalRecord>;
  addOperation(dto: AddOperationDto): Promise<MedicalRecord>;
  addChronicDisease(dto: AddChronicDiseaseDto): Promise<MedicalRecord>;
  toggleRecordVisibility(dto: ToggleVisibilityDto): Promise<MedicalRecord>;
}

class HttpHospitalService implements IHospitalService {
  async getDashboardMetrics(): Promise<HospitalDashboardMetrics> {
    try {
      const res = await apiClient.get<HospitalDashboardMetrics>("/api/hospitals/metrics");
      return res.data;
    } catch {
      throw new ServiceUnavailableError("/api/hospitals/metrics");
    }
  }

  async getMedicalRecords(search?: string): Promise<MedicalRecord[]> {
    try {
      const res = await apiClient.get<MedicalRecord[]>(
        "/api/hospitals/records",
        search ? { search } : undefined
      );
      return (res.data ?? []).map(normalizeMedicalRecord);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`GET /api/hospitals/records — ${msg}`);
    }
  }

  async getMedicalRecordByNationalNumber(nid: string): Promise<MedicalRecord | null> {
    try {
      const res = await apiClient.get<MedicalRecord>(`/api/hospitals/records/${nid}`);
      return res.data ? normalizeMedicalRecord(res.data) : null;
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`GET /api/hospitals/records/${nid} — ${msg}`);
    }
  }

  async addDiagnosis(dto: AddDiagnosisDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/diagnoses", dto);
      return normalizeMedicalRecord(res.data);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`POST /api/hospitals/records/diagnoses — ${msg}`);
    }
  }

  async addOperation(dto: AddOperationDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/operations", dto);
      return normalizeMedicalRecord(res.data);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`POST /api/hospitals/records/operations — ${msg}`);
    }
  }

  async addChronicDisease(dto: AddChronicDiseaseDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/chronic-diseases", dto);
      return normalizeMedicalRecord(res.data);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(`POST /api/hospitals/records/chronic-diseases — ${msg}`);
    }
  }

  async toggleRecordVisibility(dto: ToggleVisibilityDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.patch<MedicalRecord>(
        `/api/hospitals/records/${dto.recordId}/visibility`,
        dto
      );
      return normalizeMedicalRecord(res.data);
    } catch (err: unknown) {
      const msg = translateBackendError(err instanceof Error ? err.message : String(err));
      throw new ServiceUnavailableError(
        `PATCH /api/hospitals/records/${dto.recordId}/visibility — ${msg}`
      );
    }
  }
}

export const hospitalService: IHospitalService = new HttpHospitalService();
