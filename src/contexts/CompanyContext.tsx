import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { clearStoredCompanyId, getStoredCompanyId, setStoredCompanyId } from "@/lib/session/storage"
import { getToken } from "@/lib/auth"
import { Company, fetchUserCompanies } from "@/services/company.service"

type CompanyAccessStatus = "idle" | "loading" | "ready" | "error"

const ACTIVE_COMPANY_LOGO_KEY = "active_company_logo_url"

interface CompanyContextValue {
    companyId: string | null
    isLoading: boolean
    companies: Company[]
    activeCompany: Company | null
    activeCompanyLogoUrl: string | null
    isSingleCompany: boolean
    hasMultipleCompanies: boolean
    companyAccessStatus: CompanyAccessStatus
    companyAccessError: string | null
    setCompanyId: (id: string) => void
    clearCompanyId: () => void
    loadCompanies: (options?: { forceRefresh?: boolean }) => Promise<Company[]>
    isCompanyAccessVerified: () => boolean
}

const CompanyContext = createContext<CompanyContextValue | undefined>(undefined)

export function CompanyProvider({ children }: { children: React.ReactNode }) {
    const [companyId, setCompanyIdState] = useState<string | null>(null)
    const [isLoading, setIsLoading] = useState(true)
    const [companies, setCompanies] = useState<Company[]>([])
    const [companyAccessStatus, setCompanyAccessStatus] = useState<CompanyAccessStatus>("idle")
    const [companyAccessError, setCompanyAccessError] = useState<string | null>(null)
    const companiesRef = useRef<Company[]>([])
    const loadedForTokenRef = useRef<string | null>(null)
    const activeRequestRef = useRef<Promise<Company[]> | null>(null)

    useEffect(() => {
        const stored = getStoredCompanyId()
        if (stored) {
            setCompanyIdState(stored)
        }
        setIsLoading(false)
    }, [])

    function setCompanyId(id: string) {
        setStoredCompanyId(id)
        setCompanyIdState(id)
        if (typeof window !== "undefined") {
            const matched = companiesRef.current.find((c) => String(c.id) === String(id))
            if (matched?.logo_url) {
                localStorage.setItem(ACTIVE_COMPANY_LOGO_KEY, matched.logo_url)
            } else {
                localStorage.removeItem(ACTIVE_COMPANY_LOGO_KEY)
            }
        }
    }

    function clearCompanyId() {
        clearStoredCompanyId()
        setCompanyIdState(null)
        if (typeof window !== "undefined") {
            localStorage.removeItem(ACTIVE_COMPANY_LOGO_KEY)
        }
    }

    const isCompanyAccessVerified = useCallback(() => {
        const token = getToken()
        return Boolean(token) && loadedForTokenRef.current === token
    }, [])

    const loadCompanies = useCallback(async (options: { forceRefresh?: boolean } = {}) => {
        const token = getToken()
        if (!token) {
            companiesRef.current = []
            loadedForTokenRef.current = null
            setCompanies([])
            setCompanyAccessStatus("idle")
            setCompanyAccessError(null)
            return []
        }

        const isCurrentSessionLoaded = loadedForTokenRef.current === token
        if (!options.forceRefresh && isCurrentSessionLoaded) {
            return companiesRef.current
        }

        if (activeRequestRef.current) {
            return activeRequestRef.current
        }

        setCompanyAccessStatus("loading")
        setCompanyAccessError(null)

        const request = fetchUserCompanies({ forceRefresh: options.forceRefresh })
            .then((data) => {
                companiesRef.current = data
                loadedForTokenRef.current = token
                setCompanies(data)
                setCompanyAccessStatus("ready")
                return data
            })
            .catch((error) => {
                const message = error?.message || "Gagal memverifikasi akses perusahaan"
                loadedForTokenRef.current = null
                setCompanyAccessError(message)
                setCompanyAccessStatus("error")
                throw error
            })
            .finally(() => {
                activeRequestRef.current = null
            })

        activeRequestRef.current = request
        return request
    }, [])

    const isSingleCompany = companies.length === 1
    const hasMultipleCompanies = companies.length > 1

    const activeCompany = useMemo(() => {
        if (companies.length === 0) return null
        if (isSingleCompany) return companies[0]
        return companies.find((c) => String(c.id) === String(companyId)) ?? null
    }, [companies, companyId, isSingleCompany])

    const activeCompanyLogoUrl = useMemo(() => {
        if (activeCompany?.logo_url) return activeCompany.logo_url
        if (typeof window !== "undefined") {
            return localStorage.getItem(ACTIVE_COMPANY_LOGO_KEY)
        }
        return null
    }, [activeCompany])

    return (
        <CompanyContext.Provider
            value={{
                companyId,
                isLoading,
                companies,
                activeCompany,
                activeCompanyLogoUrl,
                isSingleCompany,
                hasMultipleCompanies,
                companyAccessStatus,
                companyAccessError,
                setCompanyId,
                clearCompanyId,
                loadCompanies,
                isCompanyAccessVerified,
            }}
        >
            {children}
        </CompanyContext.Provider>
    )
}

export function useCompany() {
    const ctx = useContext(CompanyContext)
    if (!ctx) {
        throw new Error("useCompany must be used within CompanyProvider")
    }
    return ctx
}
