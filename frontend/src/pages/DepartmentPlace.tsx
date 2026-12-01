import { useParams } from 'react-router-dom';
import { isDepartmentId } from '@/lib/departments';

const TITLES: Record<string, string> = {
  legal: 'Юридическая служба',
  accounting: 'Бухгалтерия',
  technical: 'Технический отдел',
  appeals: 'Делопроизводство',
};

export function DepartmentPlace() {
  const { id } = useParams();
  const title = id && isDepartmentId(id) ? TITLES[id] : 'Раздел';

  return (
    <div>
      <h1 className="page-title">{title}</h1>
      <div className="card">
        <p>Экран этого раздела ещё не перенесён из демо.</p>
      </div>
    </div>
  );
}
