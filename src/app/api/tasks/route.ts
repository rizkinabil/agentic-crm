import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET() {
  if (!supabase) return NextResponse.json({ tasks: null, databaseConfigured: false });

  const { data, error } = await supabase.from("tasks").select("*").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ tasks: data, databaseConfigured: true });
}

export async function POST(request: Request) {
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 503 });

  const body = await request.json();
  const { data, error } = await supabase.from("tasks").insert(body).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ task: data }, { status: 201 });
}
