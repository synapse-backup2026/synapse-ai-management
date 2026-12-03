export const workspaces={
 personal:{title:'فضای شخصی پژوهشگر',description:'دفترچه، وظایف و پیش‌نویس پروژه‌های شخصی',state:'ابزار موقت مرورگر'},
 assistant:{title:'دستیار هوشمند پژوهشی',description:'آماده‌سازی درخواست و جستجوی منابع پژوهشی',state:'جستجوی منابع فعال'},
 lab:{title:'ابزارهای ضروری آزمایشگاهی',description:'محاسبات کاربردی و ابزارهای آزمایشگاهی',state:'محاسبات فعال'},
 reviewer:{title:'داور هوشمند علمی',description:'چک‌لیست بررسی اسناد علمی و ثبت نکات داوری',state:'داوری خودکار در حال توسعه'},
 ideas:{title:'اتاق هم‌اندیشی هوشمند',description:'تعریف جلسه، دستور جلسه و نقش متخصصان',state:'اجرای ایجنت‌ها در حال توسعه'},
 design:{title:'متخصص هوشمند طراحی آزمایش',description:'ساخت جدول Full Factorial Design و آماده‌سازی طرح',state:'ابزار طراحی فعال'},
 quality:{title:'متخصص هوشمند کنترل کیفیت پژوهش',description:'شمارش داده‌های خالی و ردیف‌های تکراری',state:'بررسی داده فعال'},
 vision:{title:'دستیار هوشمند پاتولوژی',description:'پیش‌نمایش، سنجش فنی و مقایسه تصاویر',state:'تفسیر تخصصی در حال توسعه'},
 molecular:{title:'متخصص هوشمند مولکولی و ژنتیک',description:'ثبت ورودی‌ها، اطلاعات آزمون و کنترل کیفیت',state:'موتور مولکولی در حال توسعه'},
 culture:{title:'متخصص هوشمند کشت سلول',description:'محاسبه Cell Viability از شمارش‌های واردشده',state:'محاسبه فعال'},
 studio:{title:'متخصص هوشمند آمار زیستی',description:'تحلیل Excel، نمودارها، Linear Regression و آزمون‌ها',state:'تحلیل آماری فعال'},
 interpretation:{title:'متخصص هوشمند تفسیر نتایج',description:'ثبت یافته‌ها، شواهد و محدودیت‌های گزارش',state:'تفسیر خودکار در حال توسعه'},
} as const;

export type WorkspaceId=keyof typeof workspaces;
export const workspaceGroups=[
 {title:'محیط کاری علمی هوشمند',ids:['personal','assistant','lab','reviewer','ideas']},
 {title:'متخصصان هوشمند پژوهشی',ids:['design','quality','vision','molecular','culture','studio','interpretation']},
] as const satisfies readonly {title:string;ids:readonly WorkspaceId[]}[];

export function isWorkspaceId(value?:string):value is WorkspaceId{
 return !!value&&Object.hasOwn(workspaces,value);
}

export const workspaceHref=(id:WorkspaceId)=>'/researcher/account?section='+id;
