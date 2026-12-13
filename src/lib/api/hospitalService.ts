import { apiClient } from "./client";
import {
  MedicalRecord,
  HospitalDashboardMetrics,
  AddDiagnosisDto,
  AddOperationDto,
  AddChronicDiseaseDto,
  ToggleVisibilityDto,
} from "@/types/hospitals";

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
      return res.data ?? [];
    } catch {
      throw new ServiceUnavailableError("/api/hospitals/records");
    }
  }

  async getMedicalRecordByNationalNumber(nid: string): Promise<MedicalRecord | null> {
    try {
      const res = await apiClient.get<MedicalRecord>(`/api/hospitals/records/${nid}`);
      return res.data ?? null;
    } catch {
      throw new ServiceUnavailableError(`/api/hospitals/records/${nid}`);
    }
  }

  async addDiagnosis(dto: AddDiagnosisDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/diagnoses", dto);
      return res.data;
    } catch {
      throw new ServiceUnavailableError("/api/hospitals/records/diagnoses");
    }
  }

  async addOperation(dto: AddOperationDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/operations", dto);
      return res.data;
    } catch {
      throw new ServiceUnavailableError("/api/hospitals/records/operations");
    }
  }

  async addChronicDisease(dto: AddChronicDiseaseDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.post<MedicalRecord>("/api/hospitals/records/chronic-diseases", dto);
      return res.data;
    } catch {
      throw new ServiceUnavailableError("/api/hospitals/records/chronic-diseases");
    }
  }

  async toggleRecordVisibility(dto: ToggleVisibilityDto): Promise<MedicalRecord> {
    try {
      const res = await apiClient.patch<MedicalRecord>(
        `/api/hospitals/records/${dto.recordId}/visibility`,
        dto
      );
      return res.data;
    } catch {
      throw new ServiceUnavailableError(`/api/hospitals/records/${dto.recordId}/visibility`);
    }
  }
}

export const hospitalService: IHospitalService = new HttpHospitalService();
