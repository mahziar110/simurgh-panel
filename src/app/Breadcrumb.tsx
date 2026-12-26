import { Link, useMatch } from 'react-router-dom';
import { displayName } from '../lib/format';
import { Icon } from '../ui/Icon';
import { useUser } from './queries';
import { useSession } from './session';

/** The way back from a user's page to the list. Other pages are one click away in the menu. */
export function Breadcrumb() {
  const { can } = useSession();
  const id = useMatch('/users/:id')?.params.id;
  const isNew = id === 'new';
  const user = useUser(id ?? '', id !== undefined && !isNew && can('USER_READ'));
  if (!id || !can('USER_READ')) return null;

  const name = isNew ? 'New user' : user.data && displayName(user.data);
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <Link to="/users">Users</Link>
      {name && (
        <>
          <Icon name="chevron" size={13} />
          <span aria-current="page">{name}</span>
        </>
      )}
    </nav>
  );
}
