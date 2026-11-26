"""Provision one Studio staff account through the database’s operator-only function.

Run on an administration workstation with Python 3, psycopg 3, a trusted CA and
libpq connection settings for the chosen environment. See README.md.
"""
from getpass import getpass
import os
import sys

import psycopg


def main():
    email = input("Staff email: ").strip().lower()
    name = input("Display name: ").strip()
    password = getpass("New Studio password: ")
    if password != getpass("Repeat Studio password: "):
        sys.exit("Passwords differ.")
    if len(password) < 12 or len(password.encode("utf-8")) > 72:
        sys.exit("Use at least 12 characters and at most 72 UTF-8 bytes.")
    # Require the host, role and trusted certificate from the operator.
    if not (os.environ.get("PGSERVICE") or (os.environ.get("PGHOST") and os.environ.get("PGUSER"))):
        sys.exit("Set PGSERVICE, or PGHOST and PGUSER, for your operator connection.")
    try:
        with psycopg.connect(sslmode="verify-full", connect_timeout=10) as connection:
            connection.execute("SELECT automania_private.set_staff(%s,%s,%s)", (email, name, password))
    except psycopg.Error:
        sys.exit("Provisioning failed. Check the selected database, TLS, operator privileges and input.")
    print("Staff account provisioned. Its previous Studio sessions have been revoked.")


if __name__ == "__main__":
    main()
