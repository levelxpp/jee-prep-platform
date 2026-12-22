"""JEE Advanced 2023 Paper 1 - Chemistry (transcribed from the official paper)."""

CHEMISTRY = [
    dict(n=1, type="multiple", chapter="Metallurgy", topic="Extraction processes", difficulty="easy",
         text=r"The correct statement(s) related to processes involved in the extraction of metals is(are)",
         options={
             "A": r"Roasting of Malachite produces Cuprite.",
             "B": r"Calcination of Calamine produces Zincite.",
             "C": r"Copper pyrites is heated with silica in a reverberatory furnace to remove iron.",
             "D": r"Impure silver is treated with aqueous KCN in the presence of oxygen followed by reduction with zinc metal.",
         },
         key=["B", "C", "D"],
         solution=r"Malachite $\text{CuCO}_3\cdot\text{Cu(OH)}_2$ gives CuO (not cuprite $\text{Cu}_2\text{O}$) on heating. Calamine $\text{ZnCO}_3\to\text{ZnO}$ (zincite). "
                  r"Iron in copper pyrites is removed as $\text{FeSiO}_3$ slag. Silver is leached with cyanide and air, then displaced by zinc."),
    dict(n=2, type="multiple", chapter="Aldehydes, ketones and nitriles", topic="Grignard reactions and stereochemistry", difficulty="medium", figure="chemistry-2",
         text=r"In the following reactions, **P**, **Q**, **R**, and **S** are the major products (see the reaction scheme). "
              r"The correct statement(s) about **P**, **Q**, **R**, and **S** is(are)",
         options={
             "A": r"Both **P** and **Q** have asymmetric carbon(s).",
             "B": r"Both **Q** and **R** have asymmetric carbon(s).",
             "C": r"Both **P** and **R** have asymmetric carbon(s).",
             "D": r"**P** has asymmetric carbon(s), **S** does **not** have any asymmetric carbon.",
         },
         key=["C", "D"],
         solution=r"P is a tertiary alcohol $\text{CH}_3\text{CH}_2\text{CH(CH}_3)\text{CH}_2\text{C(OH)Ph}_2$ (the ring-bearing carbon chain keeps a stereocentre). "
                  r"Q is $\text{PhC(OH)(CH}_3)\text{Ph}$ = $\text{Ph}_2\text{C(OH)CH}_3$, achiral. R is $\text{CH}_3\text{CH}_2\text{C(OH)(Ph)CH}_2\text{Ph}$, chiral. "
                  r"S is an $\alpha,\beta$-unsaturated acid after dehydration, with no stereocentre."),
    dict(n=3, type="multiple", chapter="Carboxylic acids and derivatives", topic="Hydroboration, HVZ and Friedel-Crafts acylation", difficulty="medium", figure="chemistry-3",
         text=r"Consider the following reaction scheme and choose the correct option(s) for the major products **Q**, **R** and **S**.",
         options={"A": "", "B": "", "C": "", "D": ""},
         option_figures={"A": "chemistry-3A", "B": "chemistry-3B", "C": "chemistry-3C", "D": "chemistry-3D"},
         key=["B"],
         solution=r"Hydroboration-oxidation gives P = $\text{PhCH}_2\text{CH}_2\text{OH}$. Oxidation and HVZ give Q = $\text{PhCH(Cl)COOH}$. "
                  r"$\text{SOCl}_2$, NaCN and hydrolysis give R = $\text{PhCH}_2\text{CH}_2\text{COOH}$, which cyclises in conc. $\text{H}_2\text{SO}_4$ to S = 1-indanone."),
    dict(n=4, type="single", chapter="d-block elements", topic="Qualitative analysis of Mn compounds", difficulty="medium", figure="chemistry-4",
         text=r"In the scheme given below, **X** and **Y**, respectively, are",
         options={
             "A": r"$\text{CrO}_4^{2-}$ and $\text{Br}_2$",
             "B": r"$\text{MnO}_4^{2-}$ and $\text{Cl}_2$",
             "C": r"$\text{MnO}_4^{-}$ and $\text{Cl}_2$",
             "D": r"$\text{MnSO}_4$ and HOCl",
         },
         key=["C"],
         solution=r"The metal halide is $\text{MnCl}_2$: NaOH gives white $\text{Mn(OH)}_2$ (P) and NaCl in the filtrate (Q). "
                  r"$\text{PbO}_2$/acid oxidises $\text{Mn}^{2+}$ to purple $\text{MnO}_4^-$ (X); chloride with $\text{MnO(OH)}_2$/conc. $\text{H}_2\text{SO}_4$ gives $\text{Cl}_2$ (Y)."),
    dict(n=5, type="single", chapter="Electrochemistry", topic="Ostwald's dilution law and conductivity", difficulty="medium",
         text=r"Plotting $1/\Lambda_m$ against $c\Lambda_m$ for aqueous solutions of a monobasic weak acid (HX) resulted in a straight line with y-axis "
              r"intercept of P and slope of S. The ratio P/S is"
              "\n\n"
              r"[$\Lambda_m$ = molar conductivity, $\Lambda_m^\circ$ = limiting molar conductivity, $c$ = molar concentration, $K_a$ = dissociation constant of HX]",
         options={
             "A": r"$K_a\Lambda_m^\circ$",
             "B": r"$K_a\Lambda_m^\circ/2$",
             "C": r"$2K_a\Lambda_m^\circ$",
             "D": r"$1/(K_a\Lambda_m^\circ)$",
         },
         key=["A"],
         solution=r"$K_a=\frac{c\alpha^2}{1-\alpha}$ with $\alpha=\frac{\Lambda_m}{\Lambda_m^\circ}$ rearranges to "
                  r"$\frac{1}{\Lambda_m}=\frac{1}{\Lambda_m^\circ}+\frac{c\Lambda_m}{K_a(\Lambda_m^\circ)^2}$, so $\frac PS=K_a\Lambda_m^\circ$."),
    dict(n=6, type="single", chapter="Ionic equilibrium", topic="Solubility of salts of weak acids", difficulty="medium",
         text=r"On decreasing the $p$H from 7 to 2, the solubility of a sparingly soluble salt (MX) of a weak acid (HX) increased from "
              r"$10^{-4}\ \text{mol L}^{-1}$ to $10^{-3}\ \text{mol L}^{-1}$. The $p\text{K}_\text{a}$ of HX is",
         options={"A": "3", "B": "4", "C": "5", "D": "2"},
         key=["B"],
         solution=r"$s^2=K_{sp}\left(1+\frac{[\text{H}^+]}{K_a}\right)$. At pH 7, $K_{sp}\approx10^{-8}$. At pH 2, $10^{-6}=10^{-8}\left(1+\frac{10^{-2}}{K_a}\right)$, so $K_a\approx10^{-4}$ and $pK_a=4$."),
    dict(n=7, type="single", chapter="Chemistry in everyday life", topic="Kolbe reaction and aspirin", difficulty="easy", figure="chemistry-7",
         text=r"In the given reaction scheme, **P** is a phenyl alkyl ether, **Q** is an aromatic compound; **R** and **S** are the major products. "
              r"The correct statement about **S** is",
         options={
             "A": r"It primarily inhibits noradrenaline degrading enzymes.",
             "B": r"It inhibits the synthesis of prostaglandin.",
             "C": r"It is a narcotic drug.",
             "D": r"It is *ortho*-acetylbenzoic acid.",
         },
         key=["B"],
         solution=r"HI cleaves the ether to phenol (Q); Kolbe's reaction gives salicylic acid (R); acetylation gives aspirin (S), "
                  r"an analgesic that inhibits prostaglandin synthesis. Aspirin is *o*-acetoxybenzoic acid, not *o*-acetylbenzoic acid."),
    dict(n=8, type="integer", chapter="Mole concept", topic="Silicones and percentage yield", difficulty="easy",
         text=r"The stoichiometric reaction of $516$ g of dimethyldichlorosilane with water results in a tetrameric cyclic product **X** in $75\%$ yield. "
              r"The weight (in g) of **X** obtained is"
              "\n\n"
              r"[Use, molar mass ($\text{g mol}^{-1}$): H = 1, C = 12, O = 16, Si = 28, Cl = 35.5]",
         key=[222],
         solution=r"$M(\text{Me}_2\text{SiCl}_2)=129$, so $516$ g is $4$ mol, giving $1$ mol of the cyclic tetramer $[\text{Me}_2\text{SiO}]_4$ ($M=296$). At $75\%$ yield: $222$ g."),
    dict(n=9, type="integer", chapter="States of matter", topic="Compressibility factor", difficulty="easy",
         text=r"A gas has a compressibility factor of $0.5$ and a molar volume of $0.4\ \text{dm}^3\,\text{mol}^{-1}$ at a temperature of $800$ K and pressure "
              r"**x** atm. If it shows ideal gas behaviour at the same temperature and pressure, the molar volume will be **y** $\text{dm}^3\,\text{mol}^{-1}$. "
              r"The value of **x**/**y** is"
              "\n\n"
              r"[Use: Gas constant, $R=8\times10^{-2}\ \text{L atm K}^{-1}\text{mol}^{-1}$]",
         key=[100],
         solution=r"$x=\frac{ZRT}{V}=\frac{0.5\times0.08\times800}{0.4}=80$ atm and $y=\frac{RT}{x}=\frac{64}{80}=0.8$, so $x/y=100$."),
    dict(n=10, type="integer", chapter="Chemical kinetics", topic="Arrhenius equation and equilibrium", difficulty="hard", figure="chemistry-10",
         text=r"The plot of $\log k_f$ versus $1/T$ for a reversible reaction $\text{A(g)}\rightleftharpoons\text{P(g)}$ is shown. Pre-exponential factors "
              r"for the forward and backward reactions are $10^{15}\ \text{s}^{-1}$ and $10^{11}\ \text{s}^{-1}$, respectively. If the value of $\log K$ for the "
              r"reaction at $500$ K is $6$, the value of $|\log k_b|$ at $250$ K is"
              "\n\n"
              r"[$K$ = equilibrium constant of the reaction, $k_f$ = rate constant of forward reaction, $k_b$ = rate constant of backward reaction]",
         key=[5],
         solution=r"At $500$ K ($1/T=0.002$), $\log k_f=9$, so $\frac{E_f}{2.303R}\cdot0.002=6$. Then $\log k_b=9-6=3$ gives "
                  r"$\frac{E_b}{2.303R}\cdot0.002=8$. At $250$ K: $\log k_b=11-8\times2=-5$, so $|\log k_b|=5$."),
    dict(n=11, type="integer", chapter="Thermodynamics", topic="Adiabatic and isothermal processes", difficulty="medium", figure="chemistry-11",
         text=r"One mole of an ideal monoatomic gas undergoes two reversible processes ($\text{A}\to\text{B}$ and $\text{B}\to\text{C}$) as shown in the given "
              r"figure. $\text{A}\to\text{B}$ is an adiabatic process. If the total heat absorbed in the entire process ($\text{A}\to\text{B}$ and "
              r"$\text{B}\to\text{C}$) is $RT_2\ln10$, the value of $2\log V_3$ is"
              "\n\n"
              r"[Use, molar heat capacity of the gas at constant pressure, $C_{p,m}=\frac52R$]",
         key=[7],
         solution=r"Only $\text{B}\to\text{C}$ (isothermal) absorbs heat: $RT_2\ln\frac{V_3}{V_2}=RT_2\ln10$, so $V_3=10V_2$. "
                  r"Adiabatic: $600\times10^{2/3}=60V_2^{2/3}$, so $V_2=10^{2.5}$ and $V_3=10^{3.5}$; $2\log V_3=7$."),
    dict(n=12, type="integer", chapter="Chemical equilibrium", topic="Gibbs energy and K", difficulty="medium", figure="chemistry-12",
         text=r"In a one-litre flask, $6$ moles of A undergoes the reaction $\text{A(g)}\rightleftharpoons\text{P(g)}$. The progress of product formation at "
              r"two temperatures (in Kelvin), $\text{T}_1$ and $\text{T}_2$, is shown in the figure. If $\text{T}_1=2\text{T}_2$ and "
              r"$(\Delta G_2^\ominus-\Delta G_1^\ominus)=RT_2\ln x$, then the value of $x$ is"
              "\n\n"
              r"[$\Delta G_1^\ominus$ and $\Delta G_2^\ominus$ are standard Gibb's free energy change for the reaction at temperatures $\text{T}_1$ and $\text{T}_2$, respectively.]",
         key=[8],
         solution=r"$K_1=\frac42=2$ and $K_2=\frac24=\frac12$. $\Delta G_2^\ominus-\Delta G_1^\ominus=-RT_2\ln\frac12+2RT_2\ln2=RT_2\ln8$, so $x=8$."),
    dict(n=13, type="integer", chapter="Amines", topic="Hybridisation in reaction products", difficulty="hard", figure="chemistry-13",
         text=r"The total number of $sp^2$ hybridised carbon atoms in the major product **P** (a non-heterocyclic compound) of the following reaction is",
         key=[28],
         solution=r"$\text{LiAlH}_4$ reduces all four nitriles to $-\text{CH}_2\text{NH}_2$. Each amine condenses with acetophenone to an imine "
                  r"$\text{C}=\text{N}$: each of the four imine units has $1$ imine carbon $+\ 6$ aromatic carbons, $4\times7=28$."),
    dict(n=14, type="single", chapter="p-block elements", topic="Oxoacids of phosphorus", difficulty="easy",
         text=r"Match the reactions (in the given stoichiometry of the reactants) in List-I with one of their products given in List-II and choose the correct option."
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) $\text{P}_2\text{O}_3+3\text{H}_2\text{O}\to$ | (1) $\text{P(O)(OCH}_3)\text{Cl}_2$ |" "\n"
              r"| (Q) $\text{P}_4+3\text{NaOH}+3\text{H}_2\text{O}\to$ | (2) $\text{H}_3\text{PO}_3$ |" "\n"
              r"| (R) $\text{PCl}_5+\text{CH}_3\text{COOH}\to$ | (3) $\text{PH}_3$ |" "\n"
              r"| (S) $\text{H}_3\text{PO}_2+2\text{H}_2\text{O}+4\text{AgNO}_3\to$ | (4) $\text{POCl}_3$ |" "\n"
              r"| | (5) $\text{H}_3\text{PO}_4$ |",
         options={
             "A": r"$P\to2;\ Q\to3;\ R\to1;\ S\to5$",
             "B": r"$P\to3;\ Q\to5;\ R\to4;\ S\to2$",
             "C": r"$P\to5;\ Q\to2;\ R\to1;\ S\to3$",
             "D": r"$P\to2;\ Q\to3;\ R\to4;\ S\to5$",
         },
         key=["D"],
         solution=r"$\text{P}_2\text{O}_3$ is the anhydride of $\text{H}_3\text{PO}_3$; white phosphorus with NaOH gives $\text{PH}_3$; "
                  r"$\text{PCl}_5$ converts acetic acid to acetyl chloride with $\text{POCl}_3$; $\text{H}_3\text{PO}_2$ reduces $\text{Ag}^+$ and is oxidised to $\text{H}_3\text{PO}_4$."),
    dict(n=15, type="single", chapter="Coordination compounds", topic="Crystal field splitting", difficulty="medium",
         text=r"Match the electronic configurations in List-I with appropriate metal complex ions in List-II and choose the correct option."
              "\n\n"
              r"[Atomic Number: Fe = 26, Mn = 25, Co = 27]"
              "\n\n"
              r"| List-I | List-II |" "\n"
              r"|---|---|" "\n"
              r"| (P) $t_{2g}^6\,e_g^0$ | (1) $[\text{Fe(H}_2\text{O)}_6]^{2+}$ |" "\n"
              r"| (Q) $t_{2g}^3\,e_g^2$ | (2) $[\text{Mn(H}_2\text{O)}_6]^{2+}$ |" "\n"
              r"| (R) $e^2\,t_2^3$ | (3) $[\text{Co(NH}_3)_6]^{3+}$ |" "\n"
              r"| (S) $t_{2g}^4\,e_g^2$ | (4) $[\text{FeCl}_4]^-$ |" "\n"
              r"| | (5) $[\text{CoCl}_4]^{2-}$ |",
         options={
             "A": r"$P\to1;\ Q\to4;\ R\to2;\ S\to3$",
             "B": r"$P\to1;\ Q\to2;\ R\to4;\ S\to5$",
             "C": r"$P\to3;\ Q\to2;\ R\to5;\ S\to1$",
             "D": r"$P\to3;\ Q\to2;\ R\to4;\ S\to1$",
         },
         key=["D"],
         solution=r"$\text{Co}^{3+}$ ($d^6$) with $\text{NH}_3$ is low spin $t_{2g}^6$; $\text{Mn}^{2+}$ ($d^5$) with water is high spin $t_{2g}^3e_g^2$; "
                  r"tetrahedral $\text{Fe}^{3+}$ ($d^5$) is $e^2t_2^3$; $\text{Fe}^{2+}$ ($d^6$) with water is $t_{2g}^4e_g^2$."),
    dict(n=16, type="single", chapter="Haloalkanes", topic="SN1 and SN2 stereochemistry", difficulty="hard", figure="chemistry-16",
         text=r"Match the reactions in List-I (shown in the figure) with the features of their products in List-II and choose the correct option."
              "\n\n"
              r"**List-II:** (1) Inversion of configuration; (2) Retention of configuration; (3) Mixture of enantiomers; (4) Mixture of structural isomers; (5) Mixture of diastereomers",
         options={
             "A": r"$P\to1;\ Q\to2;\ R\to5;\ S\to3$",
             "B": r"$P\to2;\ Q\to1;\ R\to3;\ S\to5$",
             "C": r"$P\to1;\ Q\to2;\ R\to5;\ S\to4$",
             "D": r"$P\to2;\ Q\to4;\ R\to3;\ S\to5$",
         },
         key=["B"],
         solution=r"(P) $\text{S}_\text{N}2$ at a $\text{CH}_2$ carbon leaves the stereocentre untouched: retention. (Q) $\text{S}_\text{N}2$ at the stereocentre: inversion. "
                  r"(R) $\text{S}_\text{N}1$ at the only stereocentre: racemic mixture of enantiomers. (S) $\text{S}_\text{N}1$ at one of two stereocentres: diastereomers."),
    dict(n=17, type="single", chapter="Aldehydes and ketones", topic="Named reactions", difficulty="medium", figure="chemistry-17",
         text=r"The major products obtained from the reactions in List-II are the reactants for the named reactions mentioned in List-I. "
              r"Match List-I with List-II (shown in the figure) and choose the correct option.",
         options={
             "A": r"$P\to2;\ Q\to4;\ R\to1;\ S\to3$",
             "B": r"$P\to1;\ Q\to3;\ R\to5;\ S\to2$",
             "C": r"$P\to3;\ Q\to2;\ R\to1;\ S\to4$",
             "D": r"$P\to3;\ Q\to4;\ R\to5;\ S\to2$",
         },
         key=["D"],
         solution=r"(3) gives toluene, the Etard substrate. (4) gives a diazonium salt, used in the Gattermann reaction. (5) gives benzene, the "
                  r"Gattermann-Koch substrate. (2) gives benzoyl chloride, the Rosenmund substrate."),
]
