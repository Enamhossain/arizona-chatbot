export interface ApiError {
    status: number;
    error: string;
    message: string;
    timestamp: string;
}

export interface LoginRequest {
    username: string;
    password: string;
}

export interface LoginResponse {
    token: string;
}










