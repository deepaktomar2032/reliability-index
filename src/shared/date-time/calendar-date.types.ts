export type CalendarDate = string & { readonly __brand: 'CalendarDate' }

// Both ends included.
export type DateWindow = {
    start: CalendarDate
    end: CalendarDate
}
