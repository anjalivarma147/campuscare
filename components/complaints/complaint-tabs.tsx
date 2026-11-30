"use client"

import type { ReactNode } from "react"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

/** Design.md §13 — detail tabs: Overview · Timeline · Feedback. */
export function ComplaintTabs({
  overview,
  timeline,
  feedback,
}: {
  overview: ReactNode
  timeline: ReactNode
  feedback: ReactNode
}) {
  return (
    <Tabs defaultValue="overview">
      <TabsList variant="line" className="w-full justify-start overflow-x-auto">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="timeline">Timeline</TabsTrigger>
        <TabsTrigger value="feedback">Feedback</TabsTrigger>
      </TabsList>
      <TabsContent value="overview" className="pt-6">{overview}</TabsContent>
      <TabsContent value="timeline" className="pt-6">{timeline}</TabsContent>
      <TabsContent value="feedback" className="pt-6">{feedback}</TabsContent>
    </Tabs>
  )
}
