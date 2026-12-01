# grievanceiq
1. Project Overview
Naam: Public Grievance Redressal Portal – GrievanceIQ

Maqsad: Nagrikon (citizens) ko aasani se shikayat (complaint) darj karne aur uski status track karne ki suvidha dena, saath hi adhikariyon (officers) ko repeat hone wali samasyaon aur unki root cause (mool kaaran) pehchanne mein madad karna.

Language Support: Poora user interface English aur हिन्दी (Hindi) dono mein switch ho sakta hai (gq_lang ke zariye save hota hai).

Architecture: Yeh ek single-file client-side web application hai (index.html), jisme HTML, CSS, aur JavaScript ek saath hain. Abhi isme koi backend server nahi hai—data browser ke localStorage mein save hota hai.

2. Citizen Side (Nagrik Portal)
File Complaint Tab:

Naam, 10-digit mobile number (Indian format 6–9 se shuru hone wale numbers ke liye validation), State/UT, District, City, PIN code (6-digit), Address, Landmark, aur optional Ward/Area liya jata hai.

GPS Location (Use my current location): Browser geolocation se latitude aur longitude attach karne ka option hai.

22 Issue Themes & Auto-Classification: Water supply, water quality, pothole, waterlogging, garbage, sewer, power cut, streetlight, ration, health, encroachment, stray animals, pollution, toilet, park, transport, education, welfare, land records, corruption, safety, aur other—agar user category na chune toh description ke keywords se system khud theme detect karta hai.

Ticket & SMS Preview: Submit karne par unique Ticket ID (GR-...) banti hai, SLA ke hisaab se target resolution date calculate hoti hai, aur ek simulated SMS preview modal khulta hai.

Track Complaint Tab:

Ticket ID aur registered mobile number daalne par us device mein save complaint ki status, department, address, aur target resolution date dikhti hai.

3. Officer Dashboard & Analytics
Data Sources:

Device par submit hui complaints ka analysis.

Built-in synthetic demo dataset (12 wards, June–November 2026 ke basis par generate hota hai).

CSV file upload ya CSV text paste karne ka option (date, ward, department, description, status, closed_date jaise columns auto-detect hote hain).

Key Metrics & Charts:

KPI Cards: Total complaints aur date range, repeat rate (same ward + issue 45 din ke andar), "failed fix" rate (closure ke 30 din ke andar wahi complaint aana), average resolution days, aur 3+ complaints wale hotspots.

Chronic Hotspots Table: Repeat filings aur volume ke hisaab se rank karta hai. Kisi bhi row par click karne par Root-cause hypothesis, Immediate actions, Systemic prevention, Owner, KPI, sample complaints, aur reported locations ka playbook khulta hai.

Visualizations: Issue themes ke progress bars, top 4 themes ka monthly SVG trend line chart, aur Ward × Issue heatmap.

Early-Warning Signals: Pichhle 30 dinon ki complaints ko pehle ke baseline se compare karke achanak badhne wale issues dikhata hai.

Reports & Privacy:

Rule-based report aur AI report (user apni Anthropic API key daal kar generate kar sakta hai; key page memory mein hi rehti hai).

Report ko .md mein download ya print/PDF save karne ka option.

Privacy: Analysis aur AI report mein naam aur mobile number shamil nahi kiye jaate; normal CSV export mein bhi contact details nahi aati, jabki alag se "CSV with contact details" button diya gaya hai.

4. Deployment & Limitations
Vercel Deployment: Kyunki yeh static index.html hai, isko GitHub repo mein daal kar ya folder upload karke Vercel par bina build command ke aasani se host kiya ja sakta hai.

Current Limitations: Data sirf usi browser/device ke localStorage mein rehta hai (doosre device par shared nahi hota), aur SMS bhejne ke liye real SMS gateway abhi connected nahi hai.
