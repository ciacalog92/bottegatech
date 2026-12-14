/* Modelli Apple e codici A (copiati dal catalogo ricambi) */
window.IGModelli = (function () {
  var MODELLI = {
    iPhone: ['iPhone 8', 'iPhone 8 Plus', 'iPhone X', 'iPhone XR', 'iPhone XS', 'iPhone XS Max', 'iPhone SE 2020', 'iPhone SE 2022',
        'iPhone 11', 'iPhone 11 Pro', 'iPhone 11 Pro Max', 'iPhone 12 Mini', 'iPhone 12', 'iPhone 12 Pro', 'iPhone 12 Pro Max',
        'iPhone 13 Mini', 'iPhone 13', 'iPhone 13 Pro', 'iPhone 13 Pro Max', 'iPhone 14', 'iPhone 14 Plus', 'iPhone 14 Pro', 'iPhone 14 Pro Max',
        'iPhone 15', 'iPhone 15 Plus', 'iPhone 15 Pro', 'iPhone 15 Pro Max', 'iPhone 16e', 'iPhone 16', 'iPhone 16 Plus', 'iPhone 16 Pro', 'iPhone 16 Pro Max',
        'iPhone 17e', 'iPhone 17', 'iPhone Air', 'iPhone 17 Pro', 'iPhone 17 Pro Max'],
    iPad: ['iPad (1ª gen, 2010)', 'iPad 2 (2011)', 'iPad (3ª gen, 2012)', 'iPad (4ª gen, 2012)', 'iPad (5ª gen, 2017)', 'iPad (6ª gen, 2018)',
        'iPad (7ª gen, 2019)', 'iPad (8ª gen, 2020)', 'iPad (9ª gen, 2021)', 'iPad (10ª gen, 2022)', 'iPad A16 (11ª gen, 2025)',
        'iPad mini (1ª gen, 2012)', 'iPad mini 2 (2013)', 'iPad mini 3 (2014)', 'iPad mini 4 (2015)', 'iPad mini (5ª gen, 2019)',
        'iPad mini (6ª gen, 2021)', 'iPad mini A17 Pro (7ª gen, 2024)',
        'iPad Air (1ª gen, 2013)', 'iPad Air 2 (2014)', 'iPad Air (3ª gen, 2019)', 'iPad Air (4ª gen, 2020)', 'iPad Air (5ª gen, M1, 2022)',
        'iPad Air 11" M2 (2024)', 'iPad Air 13" M2 (2024)', 'iPad Air 11" M3 (2025)', 'iPad Air 13" M3 (2025)',
        'iPad Pro 12,9" (1ª gen, 2015)', 'iPad Pro 9,7" (2016)', 'iPad Pro 10,5" (2017)', 'iPad Pro 12,9" (2ª gen, 2017)',
        'iPad Pro 11" (1ª gen, 2018)', 'iPad Pro 12,9" (3ª gen, 2018)', 'iPad Pro 11" (2ª gen, 2020)', 'iPad Pro 12,9" (4ª gen, 2020)',
        'iPad Pro 11" (3ª gen, M1, 2021)', 'iPad Pro 12,9" (5ª gen, M1, 2021)', 'iPad Pro 11" (4ª gen, M2, 2022)', 'iPad Pro 12,9" (6ª gen, M2, 2022)',
        'iPad Pro 11" M4 (2024)', 'iPad Pro 13" M4 (2024)', 'iPad Pro 11" M5 (2025)', 'iPad Pro 13" M5 (2025)'],
    Mac: ['MacBook 12" (2015)', 'MacBook 12" (2016)', 'MacBook 12" (2017)',
        'MacBook Air 11" (2010-2015)', 'MacBook Air 13" (2010-2017)', 'MacBook Air 13" Retina (2018)', 'MacBook Air 13" Retina (2019)',
        'MacBook Air 13" Retina (2020, Intel)', 'MacBook Air 13" M1 (2020)', 'MacBook Air 13" M2 (2022)', 'MacBook Air 15" M2 (2023)',
        'MacBook Air 13" M3 (2024)', 'MacBook Air 15" M3 (2024)', 'MacBook Air 13" M4 (2025)', 'MacBook Air 15" M4 (2025)',
        'MacBook Pro 13" Retina (2012-2015)', 'MacBook Pro 15" Retina (2012-2015)', 'MacBook Pro 13" (2016-2017, 2 porte)',
        'MacBook Pro 13" Touch Bar (2016-2019)', 'MacBook Pro 15" Touch Bar (2016-2019)', 'MacBook Pro 16" (2019, Intel)',
        'MacBook Pro 13" (2020, Intel)', 'MacBook Pro 13" M1 (2020)', 'MacBook Pro 13" M2 (2022)',
        'MacBook Pro 14" M1 Pro/Max (2021)', 'MacBook Pro 16" M1 Pro/Max (2021)', 'MacBook Pro 14" M2 Pro/Max (2023)', 'MacBook Pro 16" M2 Pro/Max (2023)',
        'MacBook Pro 14" M3 (2023)', 'MacBook Pro 14" M3 Pro/Max (2023)', 'MacBook Pro 16" M3 Pro/Max (2023)',
        'MacBook Pro 14" M4 (2024)', 'MacBook Pro 14" M4 Pro/Max (2024)', 'MacBook Pro 16" M4 Pro/Max (2024)', 'MacBook Pro 14" M5 (2025)'].concat([
      'iMac 21,5" (2012-2019, Intel)', 'iMac 27" (2012-2020, Intel)', 'iMac Pro 27" (2017)', 'iMac 24" M1 (2021)', 'iMac 24" M3 (2023)', 'iMac 24" M4 (2024)',
      'Mac mini (2014, Intel)', 'Mac mini (2018, Intel)', 'Mac mini M1 (2020)', 'Mac mini M2 (2023)', 'Mac mini M4 (2024)'
    ])
  };

  /* Codici modello Apple (A1234) -> dispositivo e modello. Se un codice non e in elenco
     il modello si scrive a mano. */
  var CODICI = {};
  [
    ['iPhone', 'iPhone 8', 'A1863 A1905 A1906'], ['iPhone', 'iPhone 8 Plus', 'A1864 A1897 A1898'],
    ['iPhone', 'iPhone X', 'A1865 A1901 A1902'], ['iPhone', 'iPhone XR', 'A1984 A2105 A2106 A2108'],
    ['iPhone', 'iPhone XS', 'A1920 A2097 A2098 A2100'], ['iPhone', 'iPhone XS Max', 'A1921 A2101 A2102 A2104'],
    ['iPhone', 'iPhone 11', 'A2111 A2221 A2223'], ['iPhone', 'iPhone 11 Pro', 'A2160 A2215 A2217'],
    ['iPhone', 'iPhone 11 Pro Max', 'A2161 A2218 A2220'], ['iPhone', 'iPhone SE 2020', 'A2275 A2296 A2298'],
    ['iPhone', 'iPhone 12 Mini', 'A2176 A2398 A2399 A2400'], ['iPhone', 'iPhone 12', 'A2172 A2402 A2403 A2404'],
    ['iPhone', 'iPhone 12 Pro', 'A2341 A2406 A2407 A2408'], ['iPhone', 'iPhone 12 Pro Max', 'A2342 A2410 A2411 A2412'],
    ['iPhone', 'iPhone 13 Mini', 'A2481 A2626 A2628 A2629 A2630'], ['iPhone', 'iPhone 13', 'A2482 A2631 A2633 A2634 A2635'],
    ['iPhone', 'iPhone 13 Pro', 'A2483 A2636 A2638 A2639 A2640'], ['iPhone', 'iPhone 13 Pro Max', 'A2484 A2641 A2643 A2644 A2645'],
    ['iPhone', 'iPhone SE 2022', 'A2595 A2782 A2783 A2784 A2785'],
    ['iPhone', 'iPhone 14', 'A2649 A2881 A2882 A2883 A2884'], ['iPhone', 'iPhone 14 Plus', 'A2632 A2885 A2886 A2887 A2888'],
    ['iPhone', 'iPhone 14 Pro', 'A2650 A2889 A2890 A2891 A2892'], ['iPhone', 'iPhone 14 Pro Max', 'A2651 A2893 A2894 A2895 A2896'],
    ['iPhone', 'iPhone 15', 'A2846 A3089 A3090 A3092'], ['iPhone', 'iPhone 15 Plus', 'A2847 A3093 A3094 A3096'],
    ['iPhone', 'iPhone 15 Pro', 'A2848 A3101 A3102 A3104'], ['iPhone', 'iPhone 15 Pro Max', 'A2849 A3105 A3106 A3108'],
    ['iPhone', 'iPhone 16', 'A3081 A3286 A3287 A3288'], ['iPhone', 'iPhone 16 Plus', 'A3082 A3289 A3290 A3291'],
    ['iPhone', 'iPhone 16 Pro', 'A3083 A3292 A3293 A3294'], ['iPhone', 'iPhone 16 Pro Max', 'A3084 A3295 A3296 A3297'],

    ['iPad', 'iPad (5ª gen, 2017)', 'A1822 A1823'], ['iPad', 'iPad (6ª gen, 2018)', 'A1893 A1954'],
    ['iPad', 'iPad (7ª gen, 2019)', 'A2197 A2198 A2200'], ['iPad', 'iPad (8ª gen, 2020)', 'A2270 A2428 A2429 A2430'],
    ['iPad', 'iPad (9ª gen, 2021)', 'A2602 A2603 A2604 A2605'], ['iPad', 'iPad (10ª gen, 2022)', 'A2696 A2757 A2777'],
    ['iPad', 'iPad mini 4 (2015)', 'A1538 A1550'], ['iPad', 'iPad mini (5ª gen, 2019)', 'A2124 A2125 A2126 A2133'],
    ['iPad', 'iPad mini (6ª gen, 2021)', 'A2567 A2568 A2569'],
    ['iPad', 'iPad Air 2 (2014)', 'A1566 A1567'], ['iPad', 'iPad Air (3ª gen, 2019)', 'A2123 A2152 A2153 A2154'],
    ['iPad', 'iPad Air (4ª gen, 2020)', 'A2072 A2316 A2324 A2325'], ['iPad', 'iPad Air (5ª gen, M1, 2022)', 'A2588 A2589 A2591'],
    ['iPad', 'iPad Air 11" M2 (2024)', 'A2902 A2903 A2904'], ['iPad', 'iPad Air 13" M2 (2024)', 'A2898 A2899 A2900'],
    ['iPad', 'iPad Pro 12,9" (1ª gen, 2015)', 'A1584 A1652'], ['iPad', 'iPad Pro 9,7" (2016)', 'A1673 A1674 A1675'],
    ['iPad', 'iPad Pro 10,5" (2017)', 'A1701 A1709 A1852'], ['iPad', 'iPad Pro 12,9" (2ª gen, 2017)', 'A1670 A1671 A1821'],
    ['iPad', 'iPad Pro 11" (1ª gen, 2018)', 'A1934 A1979 A1980 A2013'], ['iPad', 'iPad Pro 12,9" (3ª gen, 2018)', 'A1876 A1895 A1983 A2014'],
    ['iPad', 'iPad Pro 11" (2ª gen, 2020)', 'A2068 A2228 A2230 A2231'], ['iPad', 'iPad Pro 12,9" (4ª gen, 2020)', 'A2069 A2229 A2232 A2233'],
    ['iPad', 'iPad Pro 11" (3ª gen, M1, 2021)', 'A2301 A2377 A2459 A2460'], ['iPad', 'iPad Pro 12,9" (5ª gen, M1, 2021)', 'A2378 A2379 A2461 A2462'],
    ['iPad', 'iPad Pro 11" (4ª gen, M2, 2022)', 'A2435 A2759 A2761 A2762'], ['iPad', 'iPad Pro 12,9" (6ª gen, M2, 2022)', 'A2436 A2437 A2764 A2766'],
    ['iPad', 'iPad Pro 11" M4 (2024)', 'A2836 A2837 A3006'], ['iPad', 'iPad Pro 13" M4 (2024)', 'A2925 A2926 A3007'],

    ['MacBook', 'MacBook 12" (2015)', 'A1534'],
    ['MacBook', 'MacBook Air 11" (2010-2015)', 'A1370 A1465'], ['MacBook', 'MacBook Air 13" (2010-2017)', 'A1369 A1466'],
    ['MacBook', 'MacBook Air 13" Retina (2018)', 'A1932'], ['MacBook', 'MacBook Air 13" Retina (2020, Intel)', 'A2179'],
    ['MacBook', 'MacBook Air 13" M1 (2020)', 'A2337'], ['MacBook', 'MacBook Air 13" M2 (2022)', 'A2681'],
    ['MacBook', 'MacBook Air 15" M2 (2023)', 'A2941'], ['MacBook', 'MacBook Air 13" M3 (2024)', 'A3113'],
    ['MacBook', 'MacBook Air 15" M3 (2024)', 'A3114'], ['MacBook', 'MacBook Air 13" M4 (2025)', 'A3240'],
    ['MacBook', 'MacBook Air 15" M4 (2025)', 'A3241'],
    ['MacBook', 'MacBook Pro 13" Retina (2012-2015)', 'A1425 A1502'], ['MacBook', 'MacBook Pro 15" Retina (2012-2015)', 'A1398'],
    ['MacBook', 'MacBook Pro 13" (2016-2017, 2 porte)', 'A1708'], ['MacBook', 'MacBook Pro 13" Touch Bar (2016-2019)', 'A1706 A1989 A2159'],
    ['MacBook', 'MacBook Pro 15" Touch Bar (2016-2019)', 'A1707 A1990'], ['MacBook', 'MacBook Pro 16" (2019, Intel)', 'A2141'],
    ['MacBook', 'MacBook Pro 13" (2020, Intel)', 'A2251 A2289'], ['MacBook', 'MacBook Pro 13" M1 (2020)', 'A2338'],
    ['MacBook', 'MacBook Pro 14" M1 Pro/Max (2021)', 'A2442'], ['MacBook', 'MacBook Pro 16" M1 Pro/Max (2021)', 'A2485'],
    ['MacBook', 'MacBook Pro 14" M2 Pro/Max (2023)', 'A2779'], ['MacBook', 'MacBook Pro 16" M2 Pro/Max (2023)', 'A2780'],
    ['MacBook', 'MacBook Pro 14" M3 (2023)', 'A2918'], ['MacBook', 'MacBook Pro 14" M3 Pro/Max (2023)', 'A2992'],
    ['MacBook', 'MacBook Pro 16" M3 Pro/Max (2023)', 'A2991']
  ].forEach(function (r) { r[2].split(' ').forEach(function (c) { CODICI[c] = [r[0], r[1]]; }); });
  /* A1932 copre Air Retina 2018 e 2019; A2338 copre MacBook Pro 13" M1 (2020) e M2 (2022) */
  var CODICI_NOTA = { A1932: 'anche 2019', A2338: 'anche M2 (2022)' };
  return { MODELLI: MODELLI, CODICI: CODICI, NOTE: CODICI_NOTA };
})();
