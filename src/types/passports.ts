import { PaginationParams } from "./api";

export type PassportType = "Regular" | "Diplomatic" | "Special";
export type PassportStatus = "Active" | "Expired" | "Canceled" | "Damaged";
export type TravelMovementType = "Entry" | "Exit";
export type BorderPortType = "Airport" | "LandPort" | "SeaPort";
export type WatchlistStatus = "Clear" | "Banned" | "UnderInvestigation";

export interface PassportRecord {
  id: string;
  personId: string;
  nationalNumber: string;
  fullName: string;
  motherName: string;
  dateOfBirth: string;
  placeOfBirth?: string;
  gender: "Male" | "Female" | "";
  nationality?: string;
  maritalStatus?: string;
  bloodGroup?: string;
  governorate?: string;
  district?: string;
  addressDetails?: string;
  photoUrl: string;
  rawPhotoUrl?: string;
  passportNumber: string; // e.g. "08451234"
  passportType: PassportType;
  passportTypeLabel: string;
  issuingBranchId: string;
  issuingBranchName: string;
  issueDate: string;
  expiryDate: string;
  status: PassportStatus;
  qrPayload: string;
  verificationUrl?: string | null;
  photoUpdatedAt?: string | null;
  isWatchlistBanned: boolean;
  watchlistReason?: string;
  createdAt: string;
}

export interface TravelRecord {
  id: string;
  passportId?: string;
  personId: string;
  nationalNumber: string;
  fullName: string;
  passportNumber: string;
  issuingBranchId?: string;
  movementType: TravelMovementType;
  destinationOrOriginCountry: string;
  portName: string;
  portType: BorderPortType;
  flightOrVehicleNumber?: string;
  officerUserId: string;
  officerName: string;
  entryDate?: string;
  exitDate?: string | null;
  timestamp: string;
  isFlagged: boolean;
  securityNotes?: string;
}

export interface PassportRequest {
  id: string;
  requestNumber: string;
  personId: string;
  nationalNumber: string;
  fullName: string;
  photoUrl: string;
  serviceType: "PASSPORT_NEW" | "PASSPORT_RENEW" | "PASSPORT_REPLACE_LOST";
  serviceName: string;
  branchId: string;
  branchName: string;
  status: "Pending" | "UnderReview" | "Approved" | "Rejected" | "Printed" | "Cancelled";
  previousPassportNumber?: string;
  fee: number;
  isPaid: boolean;
  submissionDate: string;
  completedDate?: string;
  officerNotes?: string;
  rejectionReason?: string;
  attachments: {
    name: string;
    fileUrl: string;
    type: string;
  }[];
}

export interface PassportsDirectorMetrics {
  totalIssuedPassports: number;
  issuedTodayCount: number;
  activeBorderPortsCount: number;
  pendingReviewCount: number;
  todayBorderMovementsCount: number;
  watchlistInterceptsCount: number;
  branchPerformance: {
    branchName: string;
    governorate: string;
    dailyIssuance: number;
    monthlyIssuance: number;
    status: "Optimal" | "Crowded" | "Delayed";
  }[];
  portMovementsToday: {
    portName: string;
    entryCount: number;
    exitCount: number;
  }[];
}

export interface BackendPassportDto {
  id: string;
  personId: string;
  personFullName: string;
  nationalNumber: string;
  photoUrl?: string | null;
  photoUpdatedAt?: string | null;
  passportNumber: string;
  passportType: "Regular" | "Diplomatic" | "Special" | number;
  issueDate: string;
  expiryDate: string;
  qrCodePayload?: string | null;
  verificationUrl?: string | null;
  status: "Active" | "Expired" | "Canceled" | number;
  issuingBranchId: string;
  issuingBranchName: string;
  createdAt: string;
  dateOfBirth?: string | null;
  placeOfBirth?: string | null;
  gender?: "Male" | "Female" | number | string | null;
  motherName?: string | null;
  nationality?: string | null;
  maritalStatus?: string | number | null;
  bloodGroup?: string | number | null;
  governorate?: string | null;
  district?: string | null;
  addressDetails?: string | null;
}

export interface BackendTravelRecordDto {
  id: string;
  passportId: string;
  passportNumber: string;
  personId: string;
  personFullName: string;
  nationalNumber: string;
  issuingBranchId: string;
  issuingBranchName: string;
  country: string;
  entryDate: string;
  exitDate?: string | null;
  createdAt: string;
}

export interface IssuePassportCommand {
  nationalNumber: string;
  photoUrl?: string | null;
  passportType: "Regular" | "Diplomatic" | "Special" | number;
  issuingBranchId: string;
}

export interface RenewPassportCommand {
  nationalNumber: string;
  issuingBranchId: string;
  photoUrl?: string | null;
  passportType?: "Regular" | "Diplomatic" | "Special" | number | null;
}

export interface AddTravelRecordCommand {
  passportNumber: string;
  issuingBranchId: string;
  country: string;
  entryDate: string;
  exitDate?: string | null;
}

export interface PassportRequestFilterParams extends PaginationParams {
  status?: string;
  branchId?: string;
}

export interface TravelRecordFilterParams extends PaginationParams {
  movementType?: string;
  portName?: string;
  isFlagged?: boolean;
}

export interface RecordTravelMovementDto {
  passportNumber: string;
  issuingBranchId: string;
  movementType: TravelMovementType;
  portName: string;
  portType: BorderPortType;
  destinationOrOriginCountry: string;
  flightOrVehicleNumber?: string;
  officerUserId: string;
  officerName: string;
  securityNotes?: string;
}

export interface UpdatePassportRequestStatusDto {
  requestId: string;
  status: "UnderReview" | "Approved" | "Rejected" | "Printed";
  officerNotes?: string;
  rejectionReason?: string;
}
