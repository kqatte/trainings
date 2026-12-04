"""Пример-шаблон для тренера: приложение «Энди» на данных Егора.

Все настройки (таблица, планы, рабочие веса) берутся из egor.py — правится только там.
Токена нет: это приложение ничего не пишет в таблицу Егора.
"""
import os

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "egor.py"), encoding="utf-8").read())
CLIENT = {"id": "andy", "name": "Энди", "payDay": 1}
