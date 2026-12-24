"use client"

import { useState } from "react"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { AdsStats } from "@/components/dashboard/admin/ads-stats"
import { AdsTable } from "@/components/dashboard/admin/ads-table"
import { AdForm } from "@/components/dashboard/admin/ad-form"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"

export default function AdminAdsPage() {
  const [showForm, setShowForm] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  function handleSuccess() {
    setShowForm(false)
    setRefreshKey((key) => key + 1)
  }

  return (
    <>
      <DashboardHeader title="Anúncios" description="Gerenciar serviços indicados na plataforma">
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="h-4 w-4 mr-1" />
          {showForm ? "Fechar" : "Novo anúncio"}
        </Button>
      </DashboardHeader>
      <div className="flex flex-col gap-6 p-4 md:p-6">
        <p role="status" className="rounded-xl border-2 border-warning bg-warning-soft p-4 font-semibold">
          Os anúncios estão fora do ar: nenhum aparece no site. O cadastro e o histórico continuam
          aqui.
        </p>
        <AdsStats refreshKey={refreshKey} />
        {showForm && (
          <div className="rounded-lg border p-4">
            <AdForm onSuccess={handleSuccess} />
          </div>
        )}
        <AdsTable refreshKey={refreshKey} />
      </div>
    </>
  )
}
