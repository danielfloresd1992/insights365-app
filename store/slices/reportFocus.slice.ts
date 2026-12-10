import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { ShiftName } from '@/ajax/documents.ajax'
import { signedOut } from './session.slice'

/*  NAVEGACIÓN DESDE UN AVISO DE REPORTE HACIA «REPORTES POR TURNO»
 *
 *  Cuando el usuario pulsa una notificación `report.completed` en Avisos, la estrategia guarda aquí el destino
 *  (local, fecha, turno y/o id del documento) y navega a la pestaña Reportes. ReportsPager pasa a «Por turno» y
 *  ShiftReportsSection abre exactamente ese informe y limpia el foco.
 */

export type ReportFocusTarget = {
  id: string
  establishmentId: string | null
  date: string | null
  shift: ShiftName | null
  documentId: string | null
}

type ReportFocusState = {
  target: ReportFocusTarget | null
}

const initialState: ReportFocusState = {
  target: null,
}

export const reportFocusSlice = createSlice({
  name: 'reportFocus',
  initialState,
  reducers: {
    reportFocused: (state, action: PayloadAction<ReportFocusTarget>) => {
      state.target = action.payload
    },
    reportFocusCleared: state => {
      state.target = null
    },
  },
  extraReducers: builder => {
    builder.addCase(signedOut, () => initialState)
  },
})

export const { reportFocused, reportFocusCleared } = reportFocusSlice.actions
