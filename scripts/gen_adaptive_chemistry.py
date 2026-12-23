"""Generates supabase/seed/adaptive_chemistry.sql: original chemistry practice questions
(written for JEEGPT, not copied from any book) across the adaptive chapters.
Each entry: (chapter, difficulty, type, text, options or None, answer, solution)."""
Q = [
 # ---- Mole concept
 ("Mole concept","easy","integer","How many moles of oxygen atoms are present in 0.5 mol of $\\mathrm{H_2SO_4}$?",None,"2","Each $\\mathrm{H_2SO_4}$ has 4 O atoms, so $0.5\\times4=2$ mol."),
 ("Mole concept","medium","single","What mass of $\\mathrm{CO_2}$ is formed when 16 g of methane burns completely?",["22 g","44 g","88 g","16 g"],"B","16 g $\\mathrm{CH_4}$ = 1 mol, which gives 1 mol $\\mathrm{CO_2}$ = 44 g."),
 ("Mole concept","hard","integer","What volume (in mL) of 0.1 M NaOH exactly neutralises 20 mL of 0.05 M $\\mathrm{H_2SO_4}$?",None,"20","Moles of $\\mathrm{H^+}=2\\times0.05\\times0.020=0.002$; $V=0.002/0.1=0.020$ L = 20 mL."),
 # ---- Atomic structure
 ("Atomic structure","easy","single","The maximum number of electrons in the shell with $n=3$ is",["8","18","32","9"],"B","Maximum electrons in a shell $=2n^2=18$."),
 ("Atomic structure","medium","integer","How many radial nodes does a 4d orbital have?",None,"1","Radial nodes $=n-l-1=4-2-1=1$."),
 ("Atomic structure","hard","single","An electron is accelerated from rest through a potential difference of 100 V. Its de Broglie wavelength is closest to",["0.0123 nm","0.123 nm","1.23 nm","12.3 nm"],"B","$\\lambda=\\dfrac{12.27}{\\sqrt{V}}$ Å $=1.227$ Å $\\approx0.123$ nm."),
 # ---- States of matter
 ("States of matter","easy","single","At constant temperature, the volume of a fixed amount of an ideal gas is doubled. Its pressure becomes",["double","half","four times","unchanged"],"B","Boyle's law: $PV$ is constant, so $P$ halves."),
 ("States of matter","medium","integer","At the same temperature, the ratio of the rms speed of $\\mathrm{H_2}$ to that of $\\mathrm{O_2}$ is",None,"4","$u_{rms}\\propto1/\\sqrt{M}$: $\\sqrt{32/2}=4$."),
 ("States of matter","hard","single","For a real gas at moderate pressure, a compressibility factor $Z<1$ means that",["repulsive forces dominate","attractive forces dominate","the gas behaves ideally","the gas has zero molecular volume"],"B","Attractions make the gas easier to compress than an ideal gas, so $Z<1$."),
 # ---- Thermodynamics
 ("Thermodynamics","easy","single","For a spontaneous process in an isolated system,",["$\\Delta S<0$","$\\Delta S=0$","$\\Delta S>0$","$\\Delta H>0$"],"C","Second law: the entropy of an isolated system increases in a spontaneous change."),
 ("Thermodynamics","medium","single","For $\\mathrm{N_2(g)+3H_2(g)\\rightarrow2NH_3(g)}$ at temperature $T$, $\\Delta H-\\Delta U$ equals",["$-2RT$","$+2RT$","$-RT$","$0$"],"A","$\\Delta H-\\Delta U=\\Delta n_gRT=(2-4)RT=-2RT$."),
 ("Thermodynamics","hard","integer","A reaction has $\\Delta H=-40$ kJ mol$^{-1}$ and $\\Delta S=-100$ J K$^{-1}$ mol$^{-1}$. Above what temperature (in K) is it non-spontaneous?",None,"400","$\\Delta G=\\Delta H-T\\Delta S>0$ when $T>\\dfrac{40000}{100}=400$ K."),
 # ---- Chemical equilibrium
 ("Chemical equilibrium","easy","single","Adding a catalyst to a system at equilibrium",["increases $K$","decreases $K$","shifts it to the right","does not change $K$ but equilibrium is reached faster"],"D","A catalyst speeds up both directions equally; $K$ is unchanged."),
 ("Chemical equilibrium","medium","single","For $\\mathrm{N_2O_4(g)\\rightleftharpoons2NO_2(g)}$, the relation between $K_p$ and $K_c$ is",["$K_p=K_c$","$K_p=K_c(RT)$","$K_p=K_c(RT)^{-1}$","$K_p=K_c(RT)^2$"],"B","$K_p=K_c(RT)^{\\Delta n}$ with $\\Delta n=1$."),
 ("Chemical equilibrium","hard","integer","For $\\mathrm{H_2+I_2\\rightleftharpoons2HI}$, $K_c=64$. Starting with 1 mol $\\mathrm{H_2}$ and 1 mol $\\mathrm{I_2}$ in 1 L, the moles of HI at equilibrium multiplied by 10 is",None,"16","$\\dfrac{(2x)^2}{(1-x)^2}=64\\Rightarrow\\dfrac{2x}{1-x}=8\\Rightarrow x=0.8$; HI $=1.6$ mol."),
 # ---- Ionic equilibrium
 ("Ionic equilibrium","easy","integer","What is the pH of 0.001 M HCl?",None,"3","$[\\mathrm{H^+}]=10^{-3}$, so pH $=3$."),
 ("Ionic equilibrium","medium","single","A buffer contains equal concentrations of acetic acid and sodium acetate ($pK_a=4.74$). Its pH is",["4.74","7.00","9.26","2.37"],"A","Henderson equation: pH $=pK_a+\\log1=4.74$."),
 ("Ionic equilibrium","hard","single","$K_{sp}$ of AgCl is $1.6\\times10^{-10}$. Its solubility in 0.1 M NaCl is",["$1.26\\times10^{-5}$ M","$1.6\\times10^{-9}$ M","$1.6\\times10^{-11}$ M","$1.6\\times10^{-10}$ M"],"B","Common ion: $s=K_{sp}/[\\mathrm{Cl^-}]=1.6\\times10^{-9}$ M."),
 # ---- Electrochemistry
 ("Electrochemistry","easy","single","In a galvanic cell, oxidation takes place at the",["cathode","anode","salt bridge","external circuit"],"B","Oxidation always occurs at the anode."),
 ("Electrochemistry","medium","integer","How many faradays are needed to deposit 1 mol of Al from $\\mathrm{Al^{3+}}$?",None,"3","$\\mathrm{Al^{3+}+3e^-\\rightarrow Al}$: 3 F."),
 ("Electrochemistry","hard","single","With $E^\\circ(\\mathrm{Zn^{2+}/Zn})=-0.76$ V and $E^\\circ(\\mathrm{Cu^{2+}/Cu})=+0.34$ V, $E^\\circ_{cell}$ of the Daniell cell is",["0.42 V","1.10 V","-1.10 V","0.76 V"],"B","$E^\\circ_{cell}=0.34-(-0.76)=1.10$ V."),
 # ---- Chemical kinetics
 ("Chemical kinetics","easy","single","The unit of the rate constant of a first-order reaction is",["mol L$^{-1}$ s$^{-1}$","s$^{-1}$","L mol$^{-1}$ s$^{-1}$","mol L$^{-1}$"],"B","For first order, $k=\\text{rate}/[A]$ has units s$^{-1}$."),
 ("Chemical kinetics","medium","integer","A first-order reaction has a half-life of 10 min. After 30 min the fraction left is $1/x$. Find $x$.",None,"8","30 min = 3 half-lives: $(1/2)^3=1/8$."),
 ("Chemical kinetics","hard","single","The rate of a reaction doubles for every 10 K rise. Raising the temperature from 300 K to 340 K increases the rate by a factor of",["4","8","16","32"],"C","Four 10 K steps: $2^4=16$."),
 # ---- Solutions
 ("Solutions","easy","single","Colligative properties depend on",["the nature of the solute","the number of solute particles","the colour of the solution","the molar mass of the solvent only"],"B","Colligative properties depend only on the number of solute particles."),
 ("Solutions","medium","integer","The van't Hoff factor of $\\mathrm{K_4[Fe(CN)_6]}$ on complete dissociation is",None,"5","It gives $4\\mathrm{K^+}+[\\mathrm{Fe(CN)_6}]^{4-}$: 5 ions."),
 ("Solutions","hard","single","The molality of a 10% (w/w) aqueous NaOH solution is closest to",["2.50 m","2.78 m","2.22 m","3.00 m"],"B","10 g NaOH = 0.25 mol in 90 g water: $0.25/0.090=2.78$ m."),
 # ---- Periodic table
 ("Periodic table","easy","single","Which element has the highest electronegativity?",["O","Cl","F","N"],"C","Fluorine is the most electronegative element."),
 ("Periodic table","medium","single","The correct order of first ionisation enthalpy is",["B < C < N < O","B < C < O < N","C < B < O < N","O < N < C < B"],"B","N (half-filled 2p) is higher than O; B is lowest."),
 # ---- Chemical bonding
 ("Chemical bonding","easy","single","The shape of $\\mathrm{SF_4}$ is",["tetrahedral","square planar","see-saw","trigonal pyramidal"],"C","4 bond pairs + 1 lone pair: see-saw."),
 ("Chemical bonding","medium","integer","What is the bond order of $\\mathrm{O_2}$?",None,"2","MO theory: $(10-6)/2=2$."),
 ("Chemical bonding","medium","integer","How many lone pairs are on the Xe atom in $\\mathrm{XeF_4}$?",None,"2","Xe has 8 valence electrons; 4 bonds use 4, leaving 2 lone pairs (square planar)."),
 ("Chemical bonding","hard","single","Which of these is paramagnetic?",["$\\mathrm{N_2}$","CO","$\\mathrm{O_2}$","$\\mathrm{NO^+}$"],"C","$\\mathrm{O_2}$ has two unpaired electrons in $\\pi^*$ orbitals."),
 # ---- Coordination compounds
 ("Coordination compounds","easy","integer","What is the oxidation state of Fe in $\\mathrm{K_4[Fe(CN)_6]}$?",None,"2","$4(+1)+x+6(-1)=0\\Rightarrow x=+2$."),
 ("Coordination compounds","medium","integer","How many unpaired electrons are there in $[\\mathrm{CoF_6}]^{3-}$?",None,"4","$\\mathrm{Co^{3+}}$ is $d^6$; $\\mathrm{F^-}$ is weak field, so high spin: 4 unpaired."),
 ("Coordination compounds","medium","integer","How many geometrical isomers does $[\\mathrm{Co(NH_3)_4Cl_2}]^+$ have?",None,"2","Octahedral $\\mathrm{MA_4B_2}$: cis and trans."),
 ("Coordination compounds","hard","single","Which complex shows geometrical isomerism?",["$[\\mathrm{Pt(NH_3)_2Cl_2}]$ (square planar)","$[\\mathrm{Zn(NH_3)_4}]^{2+}$ (tetrahedral)","$[\\mathrm{Co(NH_3)_6}]^{3+}$","$[\\mathrm{Ni(CO)_4}]$"],"A","Square planar $\\mathrm{MA_2B_2}$ has cis and trans forms; tetrahedral and $\\mathrm{MA_6}$ do not."),
 # ---- p-block
 ("p-block elements","easy","single","Which noble gas forms the largest number of compounds?",["He","Ne","Ar","Xe"],"D","Xe has the lowest ionisation enthalpy of these, so it forms compounds with F and O."),
 ("p-block elements","medium","single","The strongest acid in water among the hydrogen halides is",["HF","HCl","HBr","HI"],"D","The H–I bond is the weakest, so HI ionises most easily."),
 ("p-block elements","hard","integer","How many P–O–P bonds are there in $\\mathrm{P_4O_{10}}$?",None,"6","The $\\mathrm{P_4O_6}$ cage has 6 bridging O atoms; the 4 extra O are terminal."),
 # ---- d-block
 ("d-block elements","easy","single","Zinc is not regarded as a transition element because",["it is a liquid","its d orbitals are completely filled in the atom and its common ion","it has no d electrons","it is radioactive"],"B","$\\mathrm{Zn}$ and $\\mathrm{Zn^{2+}}$ are both $d^{10}$."),
 ("d-block elements","medium","integer","The spin-only magnetic moment of $\\mathrm{Mn^{2+}}$, to the nearest whole number of BM, is",None,"6","$d^5$, 5 unpaired: $\\sqrt{35}\\approx5.92$ BM."),
 ("d-block elements","hard","single","When $\\mathrm{KMnO_4}$ acts as an oxidant in acidic medium, the oxidation state of Mn changes from",["+7 to +4","+7 to +2","+6 to +2","+7 to +6"],"B","$\\mathrm{MnO_4^-+8H^++5e^-\\rightarrow Mn^{2+}+4H_2O}$."),
 # ---- Metallurgy
 ("Metallurgy","easy","single","Froth flotation is mainly used to concentrate",["oxide ores","sulphide ores","carbonate ores","halide ores"],"B","Sulphide ore particles are wetted by oil and rise with the froth."),
 ("Metallurgy","medium","single","In the Hall–Héroult process, cryolite is added to",["oxidise alumina","lower the melting point and increase conductivity","remove silica","act as the anode"],"B","Cryolite lowers the melting point of the electrolyte and improves its conductivity."),
 # ---- GOC
 ("General organic chemistry","easy","single","Which carbocation is the most stable?",["$\\mathrm{CH_3^+}$","$\\mathrm{CH_3CH_2^+}$","$\\mathrm{(CH_3)_2CH^+}$","$\\mathrm{(CH_3)_3C^+}$"],"D","Tertiary: most hyperconjugation and +I stabilisation."),
 ("General organic chemistry","medium","single","Which is the strongest acid?",["phenol","p-nitrophenol","p-cresol","p-methoxyphenol"],"B","$\\mathrm{-NO_2}$ (−M, −I) stabilises the phenoxide ion."),
 ("General organic chemistry","medium","integer","How many $sp^2$ carbon atoms are there in benzaldehyde ($\\mathrm{C_6H_5CHO}$)?",None,"7","6 ring carbons + the carbonyl carbon."),
 ("General organic chemistry","hard","single","Which species is aromatic?",["cyclopentadienyl cation","cyclopentadienyl anion","cyclobutadiene","cyclooctatetraene (tub form)"],"B","Planar, cyclic, conjugated with 6 $\\pi$ electrons (Hückel $4n+2$, $n=1$)."),
 # ---- Hydrocarbons
 ("Hydrocarbons","easy","single","The major product of HBr addition to propene (no peroxide) is",["1-bromopropane","2-bromopropane","1,2-dibromopropane","propane"],"B","Markovnikov addition via the secondary carbocation."),
 ("Hydrocarbons","medium","single","In the presence of a peroxide, HBr adds to propene to give mainly",["1-bromopropane","2-bromopropane","propan-2-ol","propyne"],"A","Free-radical (anti-Markovnikov) addition."),
 ("Hydrocarbons","hard","single","Ozonolysis of 2-methylbut-2-ene followed by Zn/$\\mathrm{H_2O}$ gives",["two molecules of acetone","acetone and acetaldehyde","two molecules of acetaldehyde","butanone and formaldehyde"],"B","$\\mathrm{(CH_3)_2C=CHCH_3}$ splits into $\\mathrm{(CH_3)_2CO}$ and $\\mathrm{CH_3CHO}$."),
 # ---- Haloalkanes
 ("Haloalkanes","easy","single","An $\\mathrm{S_N2}$ reaction at a chiral carbon proceeds with",["retention of configuration","inversion of configuration","racemisation","no change"],"B","Backside attack inverts the configuration (Walden inversion)."),
 ("Haloalkanes","medium","single","Which undergoes $\\mathrm{S_N1}$ fastest?",["methyl bromide","ethyl bromide","isopropyl bromide","tert-butyl bromide"],"D","It forms the most stable (tertiary) carbocation."),
 ("Haloalkanes","hard","single","The major product of heating 2-bromobutane with alcoholic KOH is",["but-1-ene","but-2-ene","butan-2-ol","butane"],"B","Saytzeff rule: the more substituted alkene."),
 # ---- Alcohols
 ("Alcohols, phenols and ethers","easy","single","With the Lucas reagent, turbidity appears immediately for",["primary alcohols","secondary alcohols","tertiary alcohols","methanol"],"C","Tertiary alcohols react fastest (stable tertiary carbocation)."),
 ("Alcohols, phenols and ethers","medium","single","Phenol with bromine water gives",["o-bromophenol","p-bromophenol","2,4,6-tribromophenol","bromobenzene"],"C","The strongly activating –OH directs bromination to all three o/p positions."),
 ("Alcohols, phenols and ethers","hard","single","The Reimer–Tiemann reaction of phenol ($\\mathrm{CHCl_3}$, NaOH) gives mainly",["salicylic acid","salicylaldehyde","benzaldehyde","anisole"],"B","Dichlorocarbene attack at the ortho position gives o-hydroxybenzaldehyde."),
 # ---- Aldehydes and ketones
 ("Aldehydes and ketones","easy","single","Which gives a positive Tollens' test?",["acetone","acetaldehyde","diethyl ether","benzophenone"],"B","Aldehydes reduce Tollens' reagent to a silver mirror."),
 ("Aldehydes and ketones","medium","single","Which undergoes the Cannizzaro reaction?",["acetaldehyde","propanal","benzaldehyde","acetone"],"C","It has no α-hydrogen."),
 ("Aldehydes and ketones","hard","single","Which gives a positive iodoform test?",["methanol","ethanol","propan-1-ol","benzyl alcohol"],"B","Ethanol is oxidised to acetaldehyde, which has a $\\mathrm{CH_3CO-}$ group."),
 # ---- Carboxylic acids
 ("Carboxylic acids and derivatives","easy","single","The strongest acid is",["acetic acid","chloroacetic acid","dichloroacetic acid","trichloroacetic acid"],"D","Three Cl atoms (−I) stabilise the carboxylate most."),
 ("Carboxylic acids and derivatives","medium","single","The Hell–Volhard–Zelinsky reaction gives",["an α-halo acid","an acid chloride","an ester","an amide"],"A","$\\mathrm{X_2}$/red P halogenates the α-carbon."),
 ("Carboxylic acids and derivatives","hard","single","Heating sodium propanoate with soda lime gives",["methane","ethane","propane","ethene"],"B","Decarboxylation removes one carbon: $\\mathrm{C_2H_5COONa\\rightarrow C_2H_6}$."),
 # ---- Amines
 ("Amines","easy","single","Hinsberg's reagent is",["benzenesulphonyl chloride","acetyl chloride","nitrous acid","chloroform"],"A","$\\mathrm{C_6H_5SO_2Cl}$ distinguishes 1°, 2° and 3° amines."),
 ("Amines","medium","single","Which is the most basic in water?",["$\\mathrm{NH_3}$","$\\mathrm{CH_3NH_2}$","$\\mathrm{(CH_3)_2NH}$","$\\mathrm{(CH_3)_3N}$"],"C","Best balance of +I effect and solvation of the cation."),
 ("Amines","hard","single","The Hoffmann bromamide reaction of acetamide gives",["ethylamine","methylamine","acetonitrile","acetic acid"],"B","It removes one carbon: $\\mathrm{CH_3CONH_2\\rightarrow CH_3NH_2}$."),
 # ---- Biomolecules
 ("Biomolecules","easy","single","Glucose is an",["aldopentose","aldohexose","ketohexose","ketopentose"],"B","Six carbons with an aldehyde group."),
 ("Biomolecules","medium","single","A peptide bond is",["an ester linkage","an amide linkage","a glycosidic linkage","a phosphodiester linkage"],"B","–CO–NH– between amino acids."),
]

def lit(s): return "'" + s.replace("'", "''") + "'"

out = ["-- Original adaptive chemistry questions (generated by scripts/gen_adaptive_chemistry.py).",
       "do $$", "declare qid uuid;", "begin"]
for ch, diff, typ, text, opts, ans, sol in Q:
    neg = 1 if typ == "single" else 0
    out.append(f"  insert into public.questions (subject, chapter, difficulty, question_type, text, positive_marks, negative_marks, source, visibility, tags)")
    out.append(f"  values ('Chemistry', {lit(ch)}, '{diff}', '{typ}', {lit(text)}, 4, {neg}, 'JEEGPT original', 'public', '{{adaptive}}') returning id into qid;")
    if opts:
        vals = ", ".join(f"(qid, '{'ABCD'[i]}', {lit(o)})" for i, o in enumerate(opts))
        out.append(f"  insert into public.question_options (question_id, label, text) values {vals};")
        out.append(f"  insert into public.question_keys (question_id, correct_labels) values (qid, '{{{ans}}}');")
    else:
        out.append(f"  insert into public.question_keys (question_id, answer_min, answer_max) values (qid, {ans}, {ans});")
    out.append(f"  insert into public.question_solutions (question_id, solution_text) values (qid, {lit(sol)});")
out += ["end $$;"]
open("supabase/seed/adaptive_chemistry.sql", "w").write("\n".join(out) + "\n")
print(len(Q), "questions")

# Compact, idempotent form of the same questions (for size-limited SQL consoles).
import json
data = json.dumps([[ch, d, t, tx, o, a, s] for ch, d, t, tx, o, a, s in Q], ensure_ascii=False, separators=(",", ":"))
assert "$J$" not in data
compact = f"""-- Compact form of adaptive_chemistry.sql (same questions), generated by scripts/gen_adaptive_chemistry.py.
do $$
declare e jsonb; qid uuid; typ text;
begin
  for e in select * from jsonb_array_elements($J${data}$J$::jsonb) loop
    typ := e->>2;
    continue when exists (select 1 from public.questions where source = 'JEEGPT original' and text = e->>3);
    insert into public.questions (subject, chapter, difficulty, question_type, text, positive_marks, negative_marks, source, visibility, tags)
    values ('Chemistry', e->>0, (e->>1)::public.difficulty, typ::public.question_type, e->>3, 4,
            case when typ = 'single' then 1 else 0 end, 'JEEGPT original', 'public', '{{adaptive}}') returning id into qid;
    if jsonb_typeof(e->4) = 'array' then
      insert into public.question_options (question_id, label, text)
      select qid, chr(64 + i::int), o from jsonb_array_elements_text(e->4) with ordinality x(o, i);
      insert into public.question_keys (question_id, correct_labels) values (qid, array[e->>5]);
    else
      insert into public.question_keys (question_id, answer_min, answer_max) values (qid, (e->>5)::numeric, (e->>5)::numeric);
    end if;
    insert into public.question_solutions (question_id, solution_text) values (qid, e->>6);
  end loop;
end $$;
"""
open("supabase/seed/adaptive_chemistry_compact.sql", "w").write(compact)
