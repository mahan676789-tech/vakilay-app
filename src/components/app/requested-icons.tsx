import * as React from 'react';

type IconProps = React.SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number };
// Original civil-family SVG geometry and 10-unit stroke, unchanged.

export function CivilFamilyIcon({ size = 24, strokeWidth: _strokeWidth, ...props }: IconProps) {
  return <svg width={size} height={size} viewBox="0 0 1024 1024" fill="none" stroke="currentColor" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}><path d="m350 287 272-140q22-11 38 10l199 263q20 28 1 45L600 619M165 398l180-109q24-15 43 8l205 273q17 23 6 44-12 22-32 0L374 352q-5-8-14-2l-162 99q-23 14-37-13-16-25 4-38m55 46v250q0 30 24 43l54 27 27-16m225-155v261q0 30-25 21l-59-28V620q0-17-16-25l-138-61q-14-6-14 10v220m31-222v76m478-120v199q0 21-16 30L548 874M331 591q-1-15 17-15 19 0 20 18 1 21-17 31-20-3-20-34m1-5q9 15 24 10 0 13 12 9m-35 12q-20 4-22 27l-2 38q0 14 14 14m1-50v117q0 13 12 14t12-14v-44m-23-31q15 16 36 16m-10 9v61q0 10 9 15m7-128v-3m-8 21q1-14 16-14t16 15q0 18-14 25-17-4-18-26m3-2q8 11 17 3 2 10 12 13m-30 7q-12 4-12 23v20q0 9 9 9v35q0 10 9 10 8 0 8-8v8q0 9 9 9 8 0 8-10v-34q9 1 9-10l-2-25q-2-19-14-25m-26 21v23q15 13 30 11v-28m14-74q-5-8-2-20 1-28 21-28 24 1 26 28 0 12 6 19l-10 8m-36-25q8-8 8-13 5 11 20 15 0 16-15 19-14-3-13-21m0 19q-11 5-13 22m41-22q16 7 19 26l7 49q2 15-9 14m-15-53 13 52q4 15 8 25-20 13-57 0m3 2v26q0 12 9 12 10 0 10-11v5q0 12 9 12 10 0 10-12l1-31" /></svg>;
}
