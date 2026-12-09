/* AZi Wish — گزیده‌ای از شعر کلاسیک فارسی؛ آثار در مالکیت عمومی */
(() => {
  'use strict';
  const poems = [
    { poet:'رودکی', title:'بوی جوی مولیان', text:'بوی جوی مولیان آید همی\nیاد یار مهربان آید همی' },
    { poet:'رودکی', title:'زندگی', text:'هر که ناموخت از گذشت روزگار\nنیز ناموزد ز هیچ آموزگار' },
    { poet:'فردوسی', title:'آغاز شاهنامه', text:'به نام خداوند جان و خرد\nکزین برتر اندیشه برنگذرد' },
    { poet:'فردوسی', title:'توانایی و دانایی', text:'توانا بود هر که دانا بود\nز دانش دل پیر برنا بود' },
    { poet:'خیام', title:'گذر عمر', text:'این قافلهٔ عمر عجب می‌گذرد\nدریاب دمی که با طرب می‌گذرد' },
    { poet:'خیام', title:'امروز را دریاب', text:'از دی که گذشت هیچ از او یاد مکن\nفردا که نیامده‌ست فریاد مکن' },
    { poet:'سعدی', title:'بنی‌آدم', text:'بنی‌آدم اعضای یک پیکرند\nکه در آفرینش ز یک گوهرند\nچو عضوی به درد آورد روزگار\nدگر عضوها را نماند قرار' },
    { poet:'سعدی', title:'نیکی', text:'تو نیکی می‌کن و در دجله انداز\nکه ایزد در بیابانت دهد باز' },
    { poet:'سعدی', title:'گلستان', text:'به جهان خرم از آنم که جهان خرم از اوست\nعاشقم بر همه عالم که همه عالم از اوست' },
    { poet:'عطار', title:'راه عشق', text:'تو پای به راه در نه و هیچ مپرس\nخود راه بگویدت که چون باید رفت' },
    { poet:'نظامی', title:'دانش', text:'درخت تو گر بار دانش بگیرد\nبه زیر آوری چرخ نیلوفری را' },
    { poet:'سنایی', title:'یاد خدا', text:'ملکا ذکر تو گویم که تو پاکی و خدایی\nنروم جز به همان ره که توام راهنمایی' },
    { poet:'جامی', title:'محبت', text:'هر که را جامه ز عشقی چاک شد\nاو ز حرص و عیب کلی پاک شد' },
    { poet:'مولانا', title:'نی‌نامه', text:'بشنو از نی چون حکایت می‌کند\nوز جدایی‌ها شکایت می‌کند\nکز نیستان تا مرا ببریده‌اند\nاز نفیرم مرد و زن نالیده‌اند' },
    { poet:'مولانا', title:'بازگشت به اصل', text:'هر کسی کو دور ماند از اصل خویش\nباز جوید روزگار وصل خویش' },
    { poet:'مولانا', title:'دگرگونی عشق', text:'از محبت تلخ‌ها شیرین شود\nاز محبت مس‌ها زرین شود\nاز محبت دردها صافی شود\nاز محبت دردها شافی شود' },
    { poet:'مولانا', title:'آینهٔ کردار', text:'این جهان کوه است و فعل ما ندا\nسوی ما آید نداها را صدا' },
    { poet:'مولانا', title:'تشنگی', text:'آب کم جو، تشنگی آور به دست\nتا بجوشد آبت از بالا و پست' },
    { poet:'مولانا', title:'زنده شدن', text:'مرده بدم، زنده شدم؛ گریه بدم، خنده شدم\nدولت عشق آمد و من دولت پاینده شدم' },
    { poet:'مولانا', title:'چراغ جست‌وجو', text:'دی شیخ با چراغ همی‌گشت گرد شهر\nکز دیو و دد ملولم و انسانم آرزوست' },
    { poet:'مولانا', title:'صلح و آشتی', text:'تو مگو ما را بدان شه بار نیست\nبا کریمان کارها دشوار نیست' },
    { poet:'مولانا', title:'خاموشی و معنا', text:'هر چه گویم عشق را شرح و بیان\nچون به عشق آیم خجل باشم از آن' },
    { poet:'مولانا', title:'همدلی', text:'همدلی از همزبانی بهتر است\nدرک حال یکدیگر زیباتر است' },
    { poet:'حافظ', title:'الا یا ایها الساقی', text:'الا یا ایها الساقی ادر کأساً و ناولها\nکه عشق آسان نمود اول ولی افتاد مشکل‌ها' },
    { poet:'حافظ', title:'ترک شیرازی', text:'اگر آن ترک شیرازی به دست آرد دل ما را\nبه خال هندویش بخشم سمرقند و بخارا را' },
    { poet:'حافظ', title:'صلاح کار', text:'صلاح کار کجا و من خراب کجا\nببین تفاوت ره کز کجاست تا به کجا' },
    { poet:'حافظ', title:'میخانهٔ ملکوت', text:'دوش دیدم که ملائک در میخانه زدند\nگل آدم بسرشتند و به پیمانه زدند' },
    { poet:'حافظ', title:'پرتو حسن', text:'در ازل پرتو حسنت ز تجلی دم زد\nعشق پیدا شد و آتش به همه عالم زد' },
    { poet:'حافظ', title:'درد دل', text:'سینه مالامال درد است ای دریغا مرهمی\nدل ز تنهایی به جان آمد خدا را همدمی' },
    { poet:'حافظ', title:'بازگشت یار', text:'یوسف گمگشته بازآید به کنعان غم مخور\nکلبهٔ احزان شود روزی گلستان غم مخور' },
    { poet:'حافظ', title:'فرزانه و تقدیر', text:'دلا دیدی که آن فرزانه فرزند\nچه دید اندر خم این طاق رنگین' },
    { poet:'حافظ', title:'نسیم صبح', text:'صبح است ساقیا قدحی پرشراب کن\nدور فلک درنگ ندارد شتاب کن' },
    { poet:'حافظ', title:'راه عشق', text:'در بیابان گر به شوق کعبه خواهی زد قدم\nسرزنش‌ها گر کند خار مغیلان غم مخور' },
    { poet:'حافظ', title:'دوش وقت سحر', text:'دوش وقت سحر از غصه نجاتم دادند\nواندر آن ظلمت شب آب حیاتم دادند' },
    { poet:'حافظ', title:'روزگار دگرگون', text:'رسید مژده که ایام غم نخواهد ماند\nچنان نماند چنین نیز هم نخواهد ماند' },
    { poet:'حافظ', title:'سایهٔ سرو', text:'گلعذاری ز گلستان جهان ما را بس\nزین چمن سایهٔ آن سرو روان ما را بس' },
    { poet:'حافظ', title:'عشق و امید', text:'یوسف گمگشته بازآید به کنعان غم مخور\nکلبهٔ احزان شود روزی گلستان غم مخور' },
    { poet:'مولانا', title:'یاران و راز دل', text:'هر کسی از ظن خود شد یار من\nاز درون من نجست اسرار من' },
    { poet:'مولانا', title:'ادب', text:'از خدا جوییم توفیق ادب\nبی‌ادب محروم گشت از لطف رب' },
    { poet:'مولانا', title:'زبان دل', text:'ای بسا هندو و ترک همزبان\nای بسا دو ترک چون بیگانگان' },
    { poet:'مولانا', title:'آتش عشق', text:'آتش عشق است کاندر نی فتاد\nجوشش عشق است کاندر می فتاد' },
    { poet:'سعدی', title:'نام نیک', text:'سعدیا مرد نکونام نمیرد هرگز\nمرده آن است که نامش به نکویی نبرند' },
    { poet:'سعدی', title:'کوشش و امید', text:'به راه بادیه رفتن به از نشستن باطل\nوگر مراد نیابم به قدر وسع بکوشم' },
    { poet:'سعدی', title:'قطره و دریا', text:'یکی قطره باران ز ابری چکید\nخجل شد چو پهنای دریا بدید' },
    { poet:'سعدی', title:'شتاب عمر', text:'عمر برف است و آفتاب تموز\nاندکی ماند و خواجه غره هنوز' },
    { poet:'باباطاهر', title:'ز دست دیده و دل', text:'ز دست دیده و دل هر دو فریاد\nکه هر چه دیده بیند دل کند یاد' },
    { poet:'باباطاهر', title:'نشان یار', text:'به صحرا بنگرم صحرا تو بینم\nبه دریا بنگرم دریا تو بینم\nبه هر جا بنگرم کوه و در و دشت\nنشان از قامت رعنا تو بینم' },
    { poet:'فردوسی', title:'راستی و نیرو', text:'ز نیرو بود مرد را راستی\nز سستی کژی زاید و کاستی' },
    { poet:'خیام', title:'ابر و سبزه', text:'ابر آمد و باز بر سر سبزه گریست\nبی بادهٔ گلرنگ نمی‌باید زیست' },
    { poet:'خیام', title:'فردا و امروز', text:'چون عهده نمی‌شود کسی فردا را\nحالی خوش دار این دل پر سودا را' },
    { poet:'عطار', title:'قدم در راه', text:'تو پای به راه در نه و هیچ مپرس\nخود راه بگویدت که چون باید رفت' }
  ];

  const root = document.getElementById('poetryCollection');
  if (!root) return;
  const search = document.getElementById('poetrySearch');
  const filter = document.getElementById('poetFilter');
  // Build the poet selector from the poets represented in this collection.
  const poetNames = [...new Set(poems.map(p => p.poet))];
  const existing = new Set([...filter.options].map(option => option.value));
  poetNames.forEach(name => {
    if (!existing.has(name)) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      filter.append(option);
    }
  });
  const requestedPoet = new URLSearchParams(location.search).get('poet');
  if (requestedPoet && poetNames.includes(requestedPoet)) filter.value = requestedPoet;
  const count = document.getElementById('poetryCount');

  function render() {
    const q = (search.value || '').trim().toLocaleLowerCase('fa');
    const poet = filter.value;
    const matches = poems.filter(p =>
      (poet === 'همه' || p.poet === poet) &&
      (!q || (p.title + ' ' + p.text + ' ' + p.poet).toLocaleLowerCase('fa').includes(q))
    );
    root.replaceChildren();
    matches.forEach(p => {
      const article = document.createElement('article');
      article.className = 'panel poetry-card';
      const heading = document.createElement('h3');
      heading.textContent = p.title;
      const author = document.createElement('small');
      author.className = 'poetry-author';
      author.textContent = p.poet;
      const verse = document.createElement('p');
      verse.className = 'poetry-verse';
      verse.textContent = p.text;
      article.append(heading, author, verse);
      root.append(article);
    });
    count.textContent = matches.length + ' شعر از ' + poems.length + ' گزیده';
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'برای این جست‌وجو شعری پیدا نشد.';
      root.append(empty);
    }
  }
  search.addEventListener('input', render);
  filter.addEventListener('change', render);
  render();
})();
