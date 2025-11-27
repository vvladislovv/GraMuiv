## Кабинет успеваемости (ОП.10 и др.)

### Что лежит в репозитории
- `ИСПп 23-09.1.xlsm.xlsx` — исходная ведомость.
- `generate_dashboard_data.py` — скрипт, который превращает Excel в JSON (`web/data/op10.json`).
- `web/` — статический клиент (HTML/CSS/JS) для просмотра по предметам/ФИО.
- `vercel.json` — конфигурация для деплоя на Vercel как статического сайта.

### Локальная сборка
```bash
cd /path/to/matematika
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt  # если появится
python generate_dashboard_data.py
```
После запуска появится свежий `web/data/op10.json`. Статику можно открыть локально через любой сервер:
```bash
cd web
python -m http.server 8000
# перейти на http://localhost:8000/
```

### Как деплоить на Vercel
1. **GitHub:** запушь репозиторий целиком (включая `web/` и свежий `web/data/op10.json`).
2. **Подключение:** на https://vercel.com создаёшь новый проект, выбираешь этот репо.
3. **Настройки build:**
   - Framework preset: `Other`.
   - Root Directory: `web`.
   - Build Command: пусто (или `npm run build` → удалить).
   - Output Directory: `.`.
4. **Deploy:** Vercel соберёт статику и выложит по твоему домену.
5. **Обновления:** при изменении Excel запускай `python generate_dashboard_data.py`, коммить `web/data/op10.json` и пушь — Vercel автоматически пересоберёт сайт.

### Дополнительно
- Если захочешь обновлять JSON автоматически, можно прикрутить GitHub Actions: шаг `pip install pandas openpyxl && python generate_dashboard_data.py` перед `vercel deploy`.
- Excel содержит персональные данные — храни репозиторий приватным или удаляй исходник перед публикацией.

### Ручка «Версия 1»
Используем репозиторий `https://github.com/vvladislovv/GraMuiv.git` как исходную точку. Первый релиз оформляем так:

```bash
git init
git add .
git commit -m "feat: первая версия журнала"
git branch -M main
git remote add origin https://github.com/vvladislovv/GraMuiv.git
git push -u origin main
```

Эти команды создают «ручку» (v1) — базовую версию, с которой будем продолжать разработку. В дальнейшем каждое крупное обновление (например, новое API или переработанный интерфейс) начинаем с новой ветки и объединяем через Pull Request.

