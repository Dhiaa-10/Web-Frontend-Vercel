import { apiClient } from "./client";
import { translateBackendError } from "@/lib/utils/errorTranslator";
import { PaginatedResponse } from "@/types/api";
import {
  PassportRecord,
  PassportRequest,
  TravelRecord,
  PassportsDirectorMetrics,
  PassportRequestFilterParams,
  TravelRecordFilterParams,
  RecordTravelMovementDto,
  UpdatePassportRequestStatusDto,
  BackendPassportDto,
  BackendTravelRecordDto,
  IssuePassportCommand,
  RenewPassportCommand,
  AddTravelRecordCommand,
  PassportType,
  PassportStatus,
  TravelMovementType,
} from "@/types/passports";
import { serviceRequestsService } from "./serviceRequestsService";
import { filesService } from "./filesService";
import { ServiceRequestDto, RequestStatus, CreateServiceRequestCommand } from "@/types/serviceRequests";
import { extractRawPersonFields, toRelativeUploadPath } from "./citizenMappers";
import { civilRegistryService } from "./civilRegistryService";

function mapBackendToPassportRequest(dto: ServiceRequestDto): PassportRequest {
  const status: PassportRequest["status"] =
    dto.status === "Issued"
      ? "Printed"
      : dto.status === "Approved"
      ? "Approved"
      : dto.status === "UnderReview"
      ? "UnderReview"
      : dto.status === "Rejected"
      ? "Rejected"
      : dto.status === "Cancelled"
      ? "Cancelled"
      : "Pending";

  let parsed: any = {};
  if (dto.requestDataJson) {
    try {
      parsed = JSON.parse(dto.requestDataJson);
    } catch {
      parsed = {};
    }
  }

  const sType: PassportRequest["serviceType"] =
    dto.serviceTypeCode === "PASSPORT_RENEWAL" || dto.serviceTypeCode === "PASSPORT_RENEW"
      ? "PASSPORT_RENEW"
      : dto.serviceTypeCode === "PASSPORT_REPLACE_LOST"
      ? "PASSPORT_REPLACE_LOST"
      : "PASSPORT_NEW";

  return {
    id: dto.id,
    requestNumber: dto.requestNumber,
    personId: dto.personId,
    nationalNumber: dto.nationalNumber || "",
    fullName: dto.personFullName || "",
    photoUrl: parsed.photoUrl
      ? filesService.getFullUrl(parsed.photoUrl)
      : (dto as any).personPhoto
      ? filesService.getFullUrl((dto as any).personPhoto)
      : (dto as any).photoUrl
      ? filesService.getFullUrl((dto as any).photoUrl)
      : "",
    serviceType: sType,
    serviceName: dto.serviceTypeName || "جواز سفر إلكتروني",
    branchId: dto.branchId,
    branchName: dto.branchName || "مصلحة الهجرة والجوازات",
    status,
    previousPassportNumber: parsed.previousPassportNumber || undefined,
    fee: parsed.fee ? Number(parsed.fee) : 0,
    isPaid: parsed.isPaid ?? true,
    submissionDate: dto.submissionDate || dto.createdAt,
    completedDate: dto.completedDate || undefined,
    officerNotes: dto.statusHistory?.[0]?.note || undefined,
    rejectionReason: dto.rejectionReason || undefined,
    attachments: parsed.documentUrl
      ? [
          {
            name: "مرفقات معاملة الجواز الرسمية",
            fileUrl: filesService.getFullUrl(parsed.documentUrl),
            type: "pdf",
          },
        ]
      : [],
  };
}

function mapBackendPassportToRecord(dto: BackendPassportDto): PassportRecord {
  const pType: PassportType =
    dto.passportType === "Diplomatic" || (dto.passportType as unknown) === 2
      ? "Diplomatic"
      : dto.passportType === "Special" || (dto.passportType as unknown) === 3
      ? "Special"
      : "Regular";

  const pStatus: PassportStatus =
    dto.status === "Expired" || (dto.status as unknown) === 2
      ? "Expired"
      : dto.status === "Canceled" || (dto.status as unknown) === 3
      ? "Canceled"
      : "Active";

  const typeLabels: Record<PassportType, string> = {
    Regular: "جواز سفر عادي (إلكتروني)",
    Diplomatic: "جواز سفر دبلوماسي",
    Special: "جواز سفر خاص / مهمة",
  };

  const fields = extractRawPersonFields(dto);
  const rawPhoto = fields.rawPhotoUrl || dto.photoUrl || "";

  return {
    id: dto.id,
    personId: dto.personId || fields.personId,
    nationalNumber: dto.nationalNumber || fields.nationalNumber,
    fullName: dto.personFullName || fields.fullName,
    motherName: fields.motherName,
    dateOfBirth: fields.dateOfBirth,
    placeOfBirth: fields.placeOfBirth || undefined,
    gender: fields.gender,
    nationality: fields.nationality || undefined,
    maritalStatus: fields.maritalStatus || undefined,
    bloodGroup: fields.bloodType || undefined,
    governorate: fields.governorate || undefined,
    district: fields.district || undefined,
    addressDetails: fields.addressDetails || undefined,
    photoUrl: rawPhoto ? filesService.getFullUrl(rawPhoto) : "",
    photoUpdatedAt: dto.photoUpdatedAt ?? null,
    rawPhotoUrl: rawPhoto || undefined,
    passportNumber: dto.passportNumber,
    passportType: pType,
    passportTypeLabel: typeLabels[pType],
    issuingBranchId: dto.issuingBranchId,
    issuingBranchName: dto.issuingBranchName || "فرع مصلحة الهجرة والجوازات",
    issueDate: dto.issueDate,
    expiryDate: dto.expiryDate,
    status: pStatus,
    qrPayload: dto.qrCodePayload || `HWY-PASS-${dto.passportNumber}-${dto.nationalNumber}`,
    verificationUrl: dto.verificationUrl ?? null,
    isWatchlistBanned: false,
    createdAt: dto.createdAt,
  };
}

async function enrichPassportWithCitizen(record: PassportRecord): Promise<PassportRecord> {
  if (!record.nationalNumber) return record;
  if (record.dateOfBirth && record.gender && record.motherName) return record;
  const citizen = await civilRegistryService
    .searchCitizenByNationalId(record.nationalNumber)
    .catch(() => null);
  if (!citizen) return record;
  return {
    ...record,
    fullName: record.fullName || citizen.fullName,
    motherName: record.motherName || citizen.motherName,
    dateOfBirth: record.dateOfBirth || citizen.dateOfBirth,
    placeOfBirth: record.placeOfBirth || citizen.placeOfBirth || undefined,
    gender: record.gender || citizen.gender,
    nationality: record.nationality || citizen.nationality || undefined,
    maritalStatus: record.maritalStatus || citizen.maritalStatus || undefined,
    bloodGroup: record.bloodGroup || citizen.bloodType || undefined,
    governorate: record.governorate || citizen.governorate || undefined,
    district: record.district || citizen.district || undefined,
    addressDetails: record.addressDetails || citizen.addressDetails || undefined,
    photoUrl: record.photoUrl || citizen.photoUrl,
    rawPhotoUrl: record.rawPhotoUrl || citizen.rawPhotoUrl,
  };
}

function mapBackendTravelToRecord(dto: BackendTravelRecordDto): TravelRecord {
  const movementType: TravelMovementType = dto.exitDate ? "Exit" : "Entry";
  return {
    id: dto.id,
    passportId: dto.passportId,
    personId: dto.personId,
    nationalNumber: dto.nationalNumber,
    fullName: dto.personFullName,
    passportNumber: dto.passportNumber,
    issuingBranchId: dto.issuingBranchId,
    movementType,
    destinationOrOriginCountry: dto.country,
    portName: dto.issuingBranchName || "منفذ عبور حدودي",
    portType: "Airport",
    flightOrVehicleNumber: "",
    officerUserId: "",
    officerName: "",
    entryDate: dto.entryDate,
    exitDate: dto.exitDate ?? null,
    timestamp: dto.entryDate || dto.createdAt,
    isFlagged: false,
    securityNotes: dto.exitDate ? `تاريخ المغادرة: ${dto.exitDate}` : undefined,
  };
}

export interface IPassportsService {
  getDirectorMetrics(branchId?: string): Promise<PassportsDirectorMetrics>;
  getPassports(search?: string, status?: string): Promise<PassportRecord[]>;
  getPassportById(id: string): Promise<PassportRecord | null>;
  getPassportByNumber(passportNumber: string): Promise<PassportRecord | null>;
  getPassportHistory(nationalNumber: string): Promise<PassportRecord[]>;
  issuePassport(command: IssuePassportCommand): Promise<BackendPassportDto>;
  renewPassport(command: RenewPassportCommand): Promise<BackendPassportDto>;
  addTravelRecord(command: AddTravelRecordCommand): Promise<void>;
  getTravelRecordById(id: string): Promise<TravelRecord | null>;
  getTravelRecordsByPassport(passportNumber: string): Promise<TravelRecord[]>;
  getTravelRecordsByPerson(nationalNumber: string): Promise<TravelRecord[]>;
  getTravelRecords(params?: TravelRecordFilterParams): Promise<PaginatedResponse<TravelRecord>>;
  recordTravelMovement(dto: RecordTravelMovementDto): Promise<{ record: TravelRecord; isFlagged: boolean; message: string }>;
  getPassportRequests(params?: PassportRequestFilterParams): Promise<PaginatedResponse<PassportRequest>>;
  updatePassportRequestStatus(dto: UpdatePassportRequestStatusDto): Promise<PassportRequest>;
  cancelPassportRequest(requestId: string, reason?: string): Promise<PassportRequest>;
  createPassportRequest(command: CreateServiceRequestCommand): Promise<PassportRequest>;
}

class LivePassportsService implements IPassportsService {
  public async getPassports(search?: string, status?: string): Promise<PassportRecord[]> {
    const res = await apiClient.get<BackendPassportDto[]>("/api/v1/passports");
    let items = (res.data || []).map(mapBackendPassportToRecord);

    if (search) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (p) =>
          p.passportNumber.toLowerCase().includes(q) ||
          p.fullName.toLowerCase().includes(q) ||
          p.nationalNumber.includes(q)
      );
    }

    if (status && status !== "all") {
      items = items.filter((p) => p.status === status);
    }

    return items;
  }

  public async getPassportById(id: string): Promise<PassportRecord | null> {
    try {
      const res = await apiClient.get<BackendPassportDto>(`/api/v1/passports/${id}`);
      if (!res.data) return null;
      return enrichPassportWithCitizen(mapBackendPassportToRecord(res.data));
    } catch {
      return null;
    }
  }

  public async getPassportByNumber(passportNumber: string): Promise<PassportRecord | null> {
    const all = await this.getPassports();
    const match =
      all.find((p) => p.passportNumber.toLowerCase() === passportNumber.trim().toLowerCase()) ||
      null;
    return match ? enrichPassportWithCitizen(match) : null;
  }

  public async getPassportHistory(nationalNumber: string): Promise<PassportRecord[]> {
    const nid = nationalNumber.trim();
    const res = await apiClient.get<BackendPassportDto[]>(
      `/api/v1/passports/history/${encodeURIComponent(nid)}`
    );
    const records = (res.data || []).map(mapBackendPassportToRecord);
    if (records.length === 0) return records;
    const citizen = await civilRegistryService.searchCitizenByNationalId(nid).catch(() => null);
    if (!citizen) return records;
    return records.map((record) => ({
      ...record,
      fullName: record.fullName || citizen.fullName,
      motherName: record.motherName || citizen.motherName,
      dateOfBirth: record.dateOfBirth || citizen.dateOfBirth,
      placeOfBirth: record.placeOfBirth || citizen.placeOfBirth || undefined,
      gender: record.gender || citizen.gender,
      nationality: record.nationality || citizen.nationality || undefined,
      maritalStatus: record.maritalStatus || citizen.maritalStatus || undefined,
      bloodGroup: record.bloodGroup || citizen.bloodType || undefined,
      governorate: record.governorate || citizen.governorate || undefined,
      district: record.district || citizen.district || undefined,
      addressDetails: record.addressDetails || citizen.addressDetails || undefined,
      photoUrl: record.photoUrl || citizen.photoUrl,
      rawPhotoUrl: record.rawPhotoUrl || citizen.rawPhotoUrl,
    }));
  }

  public async issuePassport(command: IssuePassportCommand): Promise<BackendPassportDto> {
    try {
      const payload: IssuePassportCommand = {
        ...command,
        photoUrl: toRelativeUploadPath(command.photoUrl) ?? null,
      };
      const res = await apiClient.post<BackendPassportDto>("/api/v1/passports", payload);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async renewPassport(command: RenewPassportCommand): Promise<BackendPassportDto> {
    try {
      const payload: RenewPassportCommand = {
        ...command,
        photoUrl: toRelativeUploadPath(command.photoUrl) ?? null,
      };
      const res = await apiClient.post<BackendPassportDto>("/api/v1/passports/renew", payload);
      return res.data!;
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async addTravelRecord(command: AddTravelRecordCommand): Promise<void> {
    try {
      const payload: AddTravelRecordCommand = {
        ...command,
        exitDate: command.exitDate?.trim() ? command.exitDate.trim() : null,
      };
      await apiClient.post("/api/v1/travel-records", payload);
    } catch (err: unknown) {
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async getTravelRecordById(id: string): Promise<TravelRecord | null> {
    try {
      const res = await apiClient.get<BackendTravelRecordDto>(`/api/v1/travel-records/${id}`);
      return res.data ? mapBackendTravelToRecord(res.data) : null;
    } catch {
      return null;
    }
  }

  public async getTravelRecordsByPassport(passportNumber: string): Promise<TravelRecord[]> {
    try {
      const res = await apiClient.get<BackendTravelRecordDto[]>(`/api/v1/travel-records/passport/${passportNumber}`);
      return (res.data || []).map(mapBackendTravelToRecord);
    } catch {
      return [];
    }
  }

  public async getTravelRecordsByPerson(nationalNumber: string): Promise<TravelRecord[]> {
    try {
      const res = await apiClient.get<BackendTravelRecordDto[]>(`/api/v1/travel-records/person/${nationalNumber}`);
      return (res.data || []).map(mapBackendTravelToRecord);
    } catch {
      return [];
    }
  }

  public async getTravelRecords(params?: TravelRecordFilterParams): Promise<PaginatedResponse<TravelRecord>> {
    try {
      let items: TravelRecord[] = [];
      const query = params?.search?.trim();

      if (query && /^\d+$/.test(query)) {
        if (query.length === 11) {
          items = await this.getTravelRecordsByPerson(query);
        } else {
          items = await this.getTravelRecordsByPassport(query);
        }
      }

      if (items.length === 0) {
        const passports = await this.getPassports();
        const recordsNested = await Promise.all(
          passports.map((p) => this.getTravelRecordsByPassport(p.passportNumber).catch(() => []))
        );
        const map = new Map<string, TravelRecord>();
        for (const list of recordsNested) {
          for (const rec of list) {
            map.set(rec.id, rec);
          }
        }
        items = Array.from(map.values());
      }

      if (params?.search) {
        const q = params.search.trim().toLowerCase();
        items = items.filter(
          (t) =>
            t.passportNumber.toLowerCase().includes(q) ||
            t.fullName.toLowerCase().includes(q) ||
            t.nationalNumber.includes(q) ||
            t.portName.toLowerCase().includes(q) ||
            t.destinationOrOriginCountry.toLowerCase().includes(q)
        );
      }

      if (params?.movementType && params.movementType !== "all") {
        items = items.filter((t) => t.movementType === params.movementType);
      }

      if (params?.portName && params.portName !== "all") {
        items = items.filter((t) => t.portName === params.portName);
      }

      items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      const totalCount = items.length;
      const page = params?.page || 1;
      const pageSize = params?.pageSize || 10;
      const totalPages = Math.ceil(totalCount / pageSize) || 1;
      const startIndex = (page - 1) * pageSize;

      return {
        items: items.slice(startIndex, startIndex + pageSize),
        totalCount,
        page,
        pageSize,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      };
    } catch {
      return {
        items: [],
        totalCount: 0,
        page: 1,
        pageSize: 10,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    }
  }

  public async recordTravelMovement(dto: RecordTravelMovementDto): Promise<{
    record: TravelRecord;
    isFlagged: boolean;
    message: string;
  }> {
    if (!dto.issuingBranchId) {
      throw new Error("معرّف فرع الجوازات مطلوب لتسجيل حركة السفر.");
    }
    const todayDate = new Date().toISOString().split("T")[0];
    await this.addTravelRecord({
      passportNumber: dto.passportNumber,
      issuingBranchId: dto.issuingBranchId,
      country: dto.destinationOrOriginCountry,
      entryDate: todayDate,
      exitDate: dto.movementType === "Exit" ? todayDate : null,
    });

    const refreshed = await this.getTravelRecordsByPassport(dto.passportNumber);
    const latest = refreshed[0] || {
      id: "new-record",
      personId: "",
      nationalNumber: "",
      fullName: "",
      passportNumber: dto.passportNumber,
      issuingBranchId: dto.issuingBranchId,
      movementType: dto.movementType,
      destinationOrOriginCountry: dto.destinationOrOriginCountry,
      portName: dto.portName,
      portType: dto.portType,
      officerUserId: dto.officerUserId,
      officerName: dto.officerName,
      entryDate: todayDate,
      exitDate: dto.movementType === "Exit" ? todayDate : null,
      timestamp: new Date().toISOString(),
      isFlagged: false,
    };

    return {
      record: latest,
      isFlagged: false,
      message: "تم تسجيل حركة السفر في المنفذ بنجاح",
    };
  }

  public async getDirectorMetrics(branchId?: string): Promise<PassportsDirectorMetrics> {
    try {
      const [allPassports, travelResponse, branchRequests] = await Promise.all([
        this.getPassports(),
        this.getTravelRecords({ pageSize: 100 }),
        serviceRequestsService.getBranchServiceRequests({ pageSize: 100 }).catch(() => ({ items: [] })),
      ]);

      const normalizedBranchId = branchId?.trim().toLowerCase();
      const passports = normalizedBranchId
        ? allPassports.filter((p) => p.issuingBranchId?.toLowerCase() === normalizedBranchId)
        : allPassports;

      const today = new Date().toISOString().split("T")[0];
      const issuedToday = passports.filter((p) => p.createdAt?.startsWith(today) || p.issueDate === today).length;
      const todayMovements = travelResponse.items.filter((t) => t.timestamp?.startsWith(today)).length;
      const pendingReviewCount = (branchRequests.items || []).filter(
        (r) => r.status === "Pending" || r.status === "UnderReview"
      ).length;

      const branchMap = new Map<string, { count: number; daily: number; name: string }>();
      passports.forEach((p) => {
        const bName = p.issuingBranchName || "فرع الجوازات الرئيسي";
        const cur = branchMap.get(bName) || { count: 0, daily: 0, name: bName };
        cur.count++;
        if (p.createdAt?.startsWith(today) || p.issueDate === today) cur.daily++;
        branchMap.set(bName, cur);
      });

      const branchPerformance = Array.from(branchMap.values()).map((b) => ({
        branchName: b.name,
        governorate: "—",
        dailyIssuance: b.daily,
        monthlyIssuance: b.count,
        status: "Optimal" as const,
      }));

      const portMap = new Map<string, { entry: number; exit: number }>();
      travelResponse.items.forEach((t) => {
        const cur = portMap.get(t.portName) || { entry: 0, exit: 0 };
        if (t.movementType === "Entry") cur.entry++;
        else cur.exit++;
        portMap.set(t.portName, cur);
      });

      const portMovementsToday = Array.from(portMap.entries()).map(([portName, val]) => ({
        portName,
        entryCount: val.entry,
        exitCount: val.exit,
      }));

      return {
        totalIssuedPassports: passports.length,
        issuedTodayCount: issuedToday,
        activeBorderPortsCount: portMovementsToday.length,
        pendingReviewCount,
        todayBorderMovementsCount: todayMovements,
        watchlistInterceptsCount: 0,
        branchPerformance,
        portMovementsToday,
      };
    } catch {
      return {
        totalIssuedPassports: 0,
        issuedTodayCount: 0,
        activeBorderPortsCount: 0,
        pendingReviewCount: 0,
        todayBorderMovementsCount: 0,
        watchlistInterceptsCount: 0,
        branchPerformance: [],
        portMovementsToday: [],
      };
    }
  }

  public async getPassportRequests(params?: PassportRequestFilterParams): Promise<PaginatedResponse<PassportRequest>> {
    try {
      const backendStatus =
        params?.status === "Printed"
          ? "Issued"
          : params?.status === "all"
          ? undefined
          : (params?.status as RequestStatus);

      const backendRes = await serviceRequestsService.getBranchServiceRequests({
        status: backendStatus,
        searchKeyword: params?.search,
        pageNumber: params?.page || 1,
        pageSize: params?.pageSize || 20,
      });

      if (backendRes.items && backendRes.items.length > 0) {
        const mapped = backendRes.items.map(mapBackendToPassportRequest);

        return {
          items: mapped,
          totalCount: backendRes.totalCount,
          page: backendRes.pageIndex,
          pageSize: params?.pageSize || 20,
          totalPages: backendRes.totalPages,
          hasNextPage: backendRes.hasNextPage,
          hasPreviousPage: backendRes.hasPreviousPage,
        };
      }
      return {
        items: [],
        totalCount: 0,
        page: backendRes.pageIndex || 1,
        pageSize: params?.pageSize || 20,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    } catch (err) {
      console.warn("[PassportsService] Backend requests failed:", err);
      return {
        items: [],
        totalCount: 0,
        page: 1,
        pageSize: params?.pageSize || 20,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      };
    }
  }

  public async updatePassportRequestStatus(dto: UpdatePassportRequestStatusDto): Promise<PassportRequest> {
    const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(dto.requestId);
    if (!isGuid) {
      throw new Error("معرّف طلب الجواز غير صالح لتحديث الحالة في الخادم.");
    }

    try {
      const backendStatus =
        dto.status === "Printed"
          ? "Issued"
          : dto.status === "Approved"
          ? "Approved"
          : dto.status === "UnderReview"
          ? "UnderReview"
          : dto.status === "Rejected"
          ? "Rejected"
          : "Pending";

      const updated = await serviceRequestsService.changeRequestStatus({
        serviceRequestId: dto.requestId,
        newStatus: backendStatus,
        note: dto.officerNotes,
        rejectionReason: dto.rejectionReason,
      });

      return mapBackendToPassportRequest(updated);
    } catch (err) {
      console.error("[PassportsService] changeRequestStatus error:", err);
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async cancelPassportRequest(requestId: string, reason?: string): Promise<PassportRequest> {
    const isGuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId);
    if (!isGuid) {
      throw new Error("معرّف طلب الجواز غير صالح للإلغاء في الخادم.");
    }

    try {
      const updated = await serviceRequestsService.cancelRequestOnBehalf({
        serviceRequestId: requestId,
        reason,
      });

      return mapBackendToPassportRequest(updated);
    } catch (err) {
      console.error("[PassportsService] cancelPassportRequest error:", err);
      throw new Error(translateBackendError(err instanceof Error ? err.message : String(err)));
    }
  }

  public async createPassportRequest(command: CreateServiceRequestCommand): Promise<PassportRequest> {
    const res = await serviceRequestsService.createRequestOnBehalf(command);
    return mapBackendToPassportRequest(res);
  }
}

export const passportsService: IPassportsService = new LivePassportsService();

