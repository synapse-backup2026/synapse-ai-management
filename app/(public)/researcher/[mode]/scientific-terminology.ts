export const terms={
 linear:{name:'Linear Regression',abbreviation:'LR',category:'statistics',description:'بررسی رابطهٔ خطی بین دو متغیر عددی',aliases:['رگرسیون','رگرسیون خطی']},
 welch:{name:"Welch’s t-test",abbreviation:'t',category:'statistics',description:'مقایسهٔ میانگین دو گروه مستقل با واریانس نابرابر',aliases:['ولچ','آزمون t','تی تست']},
 anova:{name:'One-way ANOVA',abbreviation:'ANOVA',category:'statistics',description:'مقایسهٔ میانگین گروه‌های مستقل براساس یک عامل',aliases:['آنوا','تحلیل واریانس']},
 bar:{name:'Bar Chart',abbreviation:'',category:'charts',description:'نمایش مقدارها به صورت میله‌ای',aliases:['نمودار میله‌ای']},
 line:{name:'Line Chart',abbreviation:'',category:'charts',description:'نمایش تغییر مقدار در طول یک ترتیب',aliases:['نمودار خطی']},
 scatter:{name:'Scatter Plot',abbreviation:'',category:'charts',description:'نمایش پراکندگی جفت داده‌ها',aliases:['نمودار پراکندگی']},
 factorial:{name:'Full Factorial Design',abbreviation:'DoE',category:'design',description:'جدول تمام ترکیب‌های سطح عوامل واردشده',aliases:['طراحی آزمایش','طرح عاملی']},
 viability:{name:'Cell Viability',abbreviation:'',category:'cell',description:'نسبت شمارش سلول‌های زنده به کل شمارش',aliases:['زنده‌مانی','درصد زنده مانی']},
 molarity:{name:'Molarity',abbreviation:'M',category:'lab',description:'مقدار ماده بر حسب مول در هر لیتر',aliases:['مولاریته']},
} as const;
