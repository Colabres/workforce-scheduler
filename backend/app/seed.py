import argparse
from datetime import date, time, timedelta
from sqlalchemy import select, delete
from .auth import hash_password
from .database import init_db, SessionLocal
from .models import User, Employee, Customer, Workday, Order, CustomerEmployeeHistory, AreaNeighbour
from .config import settings
from .models import OperationalRequest

# Each tuple is (start hour, end hour, customer number).
LOCAL = [
    [('Emma', [(8,10,1),(10,12,2),(14,16,3)]), ('Laura', [(8,10,4),(12,14,5),(14,16,6)]), ('Antti', [(8,11,7),(11,13,8),(13,16,9)]), ('Sofia', [(10,12,10),(12,14,11)])],
    [('Laura', [(8,10,12),(10,12,13),(14,16,14)]), ('Antti', [(8,10,15),(12,14,16),(14,16,17)]), ('Sofia', [(8,10,18),(10,12,19),(12,14,20)]), ('Anna', [(10,12,21),(14,16,22)])],
    [('Mika', [(8,11,23),(11,13,24),(14,16,25)]), ('Antti', [(8,10,1),(12,14,2),(14,16,3)]), ('Sofia', [(8,10,4),(10,12,5),(13,16,6)]), ('Anna', [(10,12,7),(12,13,8)])],
    [('Mika', [(8,10,9),(10,12,10),(14,16,11)]), ('Emma', [(8,10,12),(12,14,13),(14,16,14)]), ('Sofia', [(8,11,15),(11,13,16),(13,16,17)]), ('Anna', [(10,12,18),(12,14,19)])],
    [('Mika', [(8,10,20),(10,12,21),(14,16,22)]), ('Emma', [(8,10,23),(12,14,24),(14,16,25)]), ('Laura', [(8,10,1),(10,12,2),(12,14,3)]), ('Anna', [(10,12,4),(12,14,5)])],
    [('Mika', [(8,10,6),(10,12,7),(14,16,8)]), ('Emma', [(8,10,9),(12,14,10)]), ('Laura', [(8,11,11),(11,13,12),(13,16,13)]), ('Antti', [(10,12,14),(12,14,15)])],
    [('Mika', [(8,10,16),(10,12,17)]), ('Emma', [(8,10,18),(12,14,19),(14,16,20)]), ('Laura', [(8,10,21),(10,12,22),(12,14,23)]), ('Antti', [(10,12,24),(14,16,25)])],
]
PATTERNS = {1:[(11,13),(13,16)], 2:[(8,11),(13,16)], 3:[(8,10),(10,13)], 4:[(8,10),(12,14),(14,16)], 5:[(8,10),(10,12),(12,16)]}
NEIGHBOURS = {
    'Elias': ('02110', [0,0,1,1,3,1,4]),
    'Olivia': ('02110', [1,0,0,2,4,2,5]),
    'Oskari': ('02120', [2,3,0,0,5,3,1]),
    'Aino': ('02120', [3,4,2,0,0,4,2]),
    'Emilia': ('02130', [4,5,3,3,0,0,3]),
    'Leo': ('02130', [5,1,4,4,1,0,0]),
    'Julia': ('02150', [0,2,5,5,2,5,0]),
}
SURNAMES = ['Aalto','Laine','Niemi','Koskinen','Lehto','Salo','Maki','Kallio','Ranta','Koivu','Hakala','Heino','Lindholm','Salmi','Virtanen','Tuomi','Keto','Nurmi','Kivi','Saari','Lehtonen','Rinne','Pelto','Kangas','Korpi']

def seed(reset=False):
    init_db()
    monday = settings.demo_week_start
    with SessionLocal.begin() as db:
        if db.scalar(select(User).where(User.username == 'manager')) is None:
            db.add(User(username='manager', password_hash=hash_password('demo123'), role='manager', employee_id=None))
        if db.scalar(select(Employee.id).limit(1)) is not None and not reset:
            print('Scheduling data already exists. Use --reset to replace it.')
            return
        if reset:
            if db.scalar(select(User.id).where(User.employee_id.is_not(None)).limit(1)) is not None:
                raise RuntimeError('Employee-linked accounts exist; reset aborted to preserve accounts.')
            for model in (
                OperationalRequest,
                Order,
                CustomerEmployeeHistory,
                Workday,
                AreaNeighbour,
                Customer,
                Employee,
            ):
                db.execute(delete(model))
        employees = {name: Employee(name=name) for name in ['Mika','Emma','Laura','Antti','Sofia','Anna',*NEIGHBOURS]}
        customers = {i: Customer(name=f'{surname} (demo)', address=f'Demokuja {i}', postal_code='02100') for i,surname in enumerate(SURNAMES,1)}
        db.add_all([*employees.values(), *customers.values()])
        db.flush()
        for area in ('02110','02120','02130','02150'):
            db.add(AreaNeighbour(postal_code_a='02100', postal_code_b=area))
        history = {}
        local_count = external_count = unassigned = 0
        external_customers = {}
        def workday(name, day, area):
            db.add(Workday(employee_id=employees[name].id,date=day,start_time=time(8),end_time=time(16),postal_code=area,is_absent=False))
        def external(name, day, area, blocks):
            nonlocal external_count
            workday(name,day,area)
            for index,(start,end) in enumerate(blocks,1):
                key=(name,area,index)
                if key not in external_customers:
                    customer=Customer(name=f'Area {area} - {name} {index} (demo)',address=f'Esimerkkitie {len(external_customers)+1}',postal_code=area)
                    db.add(customer)
                    db.flush()
                    external_customers[key]=customer
                db.add(Order(customer_id=external_customers[key].id,employee_id=employees[name].id,date=day,start_time=time(start),end_time=time(end)))
                external_count+=1
        for offset, roster in enumerate(LOCAL):
            day=monday+timedelta(days=offset)
            for name, blocks in roster:
                workday(name,day,'02100')
                for start,end,cid in blocks:
                    local_count+=1
                    # Two unassigned orders on each day, selected deterministically.
                    leave_open = cid in [b[2] for b in roster[0][1][:1]] or cid in [b[2] for b in roster[-1][1][-1:]]
                    unassigned+=int(leave_open)
                    db.add(Order(customer_id=customers[cid].id,employee_id=None if leave_open else employees[name].id,date=day,start_time=time(start),end_time=time(end)))
                    history[(cid,name)]=5+(cid%4)
            for name,(area,patterns) in NEIGHBOURS.items():
                if patterns[offset]:
                    external(name,day,area,PATTERNS[patterns[offset]])
            if offset==0:
                external('Anna',day,'02110',[(8,10),(10,12),(12,14),(14,16)])
            if offset==6:
                external('Sofia',day,'02120',[(8,10),(10,12),(12,14),(14,16)])
        for cid in customers:
            for index,name in enumerate(employees):
                visits=history.get((cid,name), (cid+index)%4)
                if visits:
                    db.add(CustomerEmployeeHistory(customer_id=customers[cid].id,employee_id=employees[name].id,completed_visits=visits))
    print(f'Demo data created for {monday} through {monday+timedelta(days=6)}.')
    print(f'13 employees, {local_count} local orders ({unassigned} unassigned), {external_count} external orders.')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description='Seed fictional scheduling demo data.')
    parser.add_argument('--reset',action='store_true',help='Replace existing scheduling data; preserve manager account.')
    seed(reset=parser.parse_args().reset)
